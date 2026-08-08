library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Sends 0x5A while a fixed miso pattern (0xC3, held stable across each
-- bit's whole 4-cycle window) is presented back. A cycle-accurate Python
-- model of this exact FSM confirms: mosi reproduces 0x5A MSB-first, cs_n
-- stays low for the entire 32-cycle transfer, and rx_data lands 0xC3
-- exactly at clock edge 32 after the start pulse.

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
    -- expected mosi: 0x5A = 01011010, MSB first, one value per 4-cycle bit window
    constant mosi_expected : bit_array(0 to 31) := (
        '0','0','0','0',  '1','1','1','1',
        '0','0','0','0',  '1','1','1','1',
        '1','1','1','1',  '0','0','0','0',
        '1','1','1','1',  '0','0','0','0'
    );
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
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        start <= '1';
        wait until rising_edge(clk);
        start <= '0';

        for i in 0 to 31 loop
            miso <= miso_drive(i);
            wait until rising_edge(clk); wait for 1 ns;
            if cs_n /= '0' then
                report "FAIL: cs_n should stay low for the whole transfer (cycle " & integer'image(i) & ")"
                    severity error;
                fail_count := fail_count + 1;
            end if;
            if mosi = mosi_expected(i) then
                pass_count := pass_count + 1;
            else
                report "FAIL: mosi cycle " & integer'image(i) & " expected=" & std_logic'image(mosi_expected(i)) &
                       " got=" & std_logic'image(mosi)
                    severity error;
                fail_count := fail_count + 1;
            end if;
        end loop;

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
