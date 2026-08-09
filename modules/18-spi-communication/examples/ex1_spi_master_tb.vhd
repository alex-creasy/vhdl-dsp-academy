library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Sends 0x5A while a fixed miso pattern (0xC3, held stable across each
-- bit's whole 4-cycle window) is presented back.
--
-- mosi is checked at the RISING EDGE OF SCLK, because that is when a
-- CPHA=0 slave samples it. Checking it on every system clock instead
-- tests when the master happens to change the line, which is a different
-- and much weaker question -- and gets the answer wrong, since MOSI
-- legitimately changes on sclk's falling edge.

entity spi_master_tb is
end entity spi_master_tb;

architecture sim of spi_master_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal start    : std_logic := '0';
    signal tx_data  : std_logic_vector(7 downto 0) := x"5A";
    signal rx_data  : std_logic_vector(7 downto 0);
    signal busy     : std_logic;
    signal sclk     : std_logic;
    signal mosi     : std_logic;
    signal miso     : std_logic := '0';
    signal cs_n     : std_logic;

    type bit_array is array (natural range <>) of std_logic;
    -- miso byte 0xC3 = 11000011, MSB first, held for each bit's 4-cycle window
    constant miso_drive : bit_array(0 to 31) := (
        '1','1','1','1',  '1','1','1','1',
        '0','0','0','0',  '0','0','0','0',
        '0','0','0','0',  '0','0','0','0',
        '1','1','1','1',  '1','1','1','1'
    );
    -- 0x5A = 01011010, MSB first. ONE ENTRY PER BIT, not per clock -- see
    -- the note on the checking loop below for why that distinction is the
    -- whole point of this testbench.
    constant tx_expected : bit_array(0 to 7) := ('0','1','0','1','1','0','1','0');
begin
    clk <= not clk after 5 ns;

    dut: entity work.spi_master
        generic map (HALF_PERIOD => 2)
        port map (clk => clk, reset => reset, start => start, tx_data => tx_data,
                   rx_data => rx_data, busy => busy, sclk => sclk, mosi => mosi,
                   miso => miso, cs_n => cs_n);

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
        variable sclk_prev : std_logic := '0';
        variable bit_idx   : integer := 0;
        variable cs_ok     : boolean := true;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        start <= '1';
        wait until rising_edge(clk);
        start <= '0';

        -- CHECK MOSI WHERE THE PROTOCOL SAYS IT MATTERS: at the RISING
        -- edge of sclk, which is the instant a CPHA=0 slave samples it.
        --
        -- The first version of this testbench compared mosi against a
        -- 32-entry per-clock table instead, and reported six failures
        -- against a design that is correct. MOSI changes on the FALLING
        -- edge of sclk -- that is what CPHA=0 means -- so on the last
        -- clock of each bit window it has already advanced to the next
        -- bit. The table said that was wrong. The table was wrong.
        --
        -- Two details worth keeping, because both are instructive:
        --
        --   The failures were at cycles 3, 7, 11, 19, 23 and 27 -- every
        --   window boundary EXCEPT 15 and 31. Bits 3 and 4 of 0x5A are
        --   both '1', so an early change was invisible there. A bug that
        --   hides wherever two consecutive bits happen to agree is
        --   exactly the kind that survives a casual look at a waveform.
        --
        --   Checking every clock tests an implementation detail. Checking
        --   at the sampling edge tests the CONTRACT, and it is the same
        --   check whatever HALF_PERIOD is set to.
        for i in 0 to 31 loop
            miso <= miso_drive(i);
            wait until rising_edge(clk); wait for 1 ns;

            if cs_n /= '0' then
                report "FAIL: cs_n should stay low for the whole transfer (cycle " &
                       integer'image(i) & ")" severity error;
                cs_ok := false;
            end if;

            if sclk = '1' and sclk_prev = '0' and bit_idx <= 7 then
                if mosi = tx_expected(bit_idx) then
                    pass_count := pass_count + 1;
                else
                    report "FAIL: at the sclk rising edge for bit " &
                           integer'image(bit_idx) & " (clock " & integer'image(i) &
                           "), mosi=" & std_logic'image(mosi) & " expected " &
                           std_logic'image(tx_expected(bit_idx)) severity error;
                    fail_count := fail_count + 1;
                end if;
                bit_idx := bit_idx + 1;
            end if;
            sclk_prev := sclk;
        end loop;

        if bit_idx = 8 then
            report "PASS: exactly 8 sclk rising edges in the transfer";
            pass_count := pass_count + 1;
        else
            report "FAIL: saw " & integer'image(bit_idx) &
                   " sclk rising edges, expected 8" severity error;
            fail_count := fail_count + 1;
        end if;

        if cs_ok then
            report "PASS: cs_n stayed low for the whole 32-clock transfer";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        wait until rising_edge(clk); wait for 1 ns;  -- DONE_ST cycle: rx_data now valid, cs_n releases

        if to_integer(unsigned(rx_data)) = 16#C3# then
            report "PASS: rx_data=0xC3 recovered exactly as driven on miso";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected rx_data=0xC3, got " & integer'image(to_integer(unsigned(rx_data)))
                severity error;
            fail_count := fail_count + 1;
        end if;

        if cs_n = '1' then
            report "PASS: cs_n released after the transfer completed";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected cs_n=1 after transfer completion" severity error;
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing"
                severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
