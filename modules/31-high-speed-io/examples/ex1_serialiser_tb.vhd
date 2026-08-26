library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Sends 0x53 and checks the bits come out least-significant first, that
-- the start-of-word strobe marks exactly one bit, and that the
-- serialiser refuses a load while it is still shifting.

entity serialiser_tb is
end entity serialiser_tb;

architecture sim of serialiser_tb is
    constant W : integer := 8;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal load  : std_logic := '0';
    signal d_in  : std_logic_vector(W-1 downto 0) := (others => '0');
    signal ready : std_logic;
    signal s_out : std_logic;
    signal sof   : std_logic;


    type int_array is array (natural range <>) of integer;
    -- 0x53 = 0101_0011, least-significant bit first.
    constant expected : int_array(0 to 7) := (1, 1, 0, 0, 1, 0, 1, 0);
begin
    clk <= not clk after 5 ns;

    dut: entity work.serialiser
        generic map (WORD_WIDTH => W)
        port map (clk => clk, reset => reset, load => load, d_in => d_in,
                  ready => ready, s_out => s_out, sof => sof);

    stim: process
        variable bits_ok : boolean := true;
        variable sof_ok  : boolean := true;
        variable got     : integer;
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        if ready = '1' then
            report "PASS: ready before any load";
            pass_count := pass_count + 1;
        else
            report "FAIL: not ready when idle" severity error;
            fail_count := fail_count + 1;
        end if;

        d_in <= x"53";
        load <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        load <= '0';

        for i in 0 to 7 loop
            if s_out = '1' then got := 1; else got := 0; end if;
            if got /= expected(i) then
                report "FAIL: bit " & integer'image(i) & " expected " &
                       integer'image(expected(i)) & " got " & integer'image(got)
                    severity error;
                bits_ok := false;
            end if;

            -- sof marks the first bit and nothing else.
            if (i = 0 and sof /= '1') or (i /= 0 and sof /= '0') then
                sof_ok := false;
            end if;

            -- Mid-word, the serialiser must not accept another load.
            if i > 0 and i < 7 and ready = '1' then
                report "FAIL: ready went high mid-word, at bit " &
                       integer'image(i) severity error;
                bits_ok := false;
            end if;

            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if bits_ok then
            report "PASS: 0x53 serialised LSB-first, and no load accepted mid-word";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if sof_ok then
            report "PASS: sof marked exactly the first bit";
            pass_count := pass_count + 1;
        else
            report "FAIL: sof did not mark exactly one bit" severity error;
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" &
                   integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " &
                   integer'image(pass_count) & " passing" severity error;
        end if;
        std.env.stop;
        wait;
    end process;
end architecture sim;
