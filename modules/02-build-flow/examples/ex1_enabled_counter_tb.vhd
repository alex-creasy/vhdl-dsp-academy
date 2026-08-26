library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Drives the enable high for one cycle in four and checks the counter
-- advances once per enable, not once per clock.

entity enabled_counter_tb is
end entity enabled_counter_tb;

architecture sim of enabled_counter_tb is
    constant W   : integer := 8;
    constant DIV : integer := 4;
    constant N   : integer := 40;      -- clocks to run

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal en    : std_logic := '0';
    signal count : std_logic_vector(W-1 downto 0);

begin
    clk <= not clk after 5 ns;

    dut: entity work.enabled_counter
        generic map (WIDTH => W)
        port map (clk => clk, reset => reset, en => en, count => count);

    stim: process
        variable phase    : integer := 0;
        variable expected : integer := 0;
        variable ok       : boolean := true;
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 1 to N loop
            -- Enable high on one cycle in DIV.
            if phase = 0 then en <= '1'; else en <= '0'; end if;

            wait until rising_edge(clk); wait for 1 ns;

            -- The counter advances on the edge where en was high.
            if phase = 0 then expected := expected + 1; end if;
            phase := (phase + 1) mod DIV;

            if to_integer(unsigned(count)) /= expected then
                report "FAIL: after clock " & integer'image(i) &
                       " expected " & integer'image(expected) &
                       " got " & integer'image(to_integer(unsigned(count)))
                    severity error;
                ok := false;
            end if;
        end loop;
        en <= '0';

        if ok then
            report "PASS: counter advanced once per enable, not once per clock";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- N clocks with one enable in DIV means N/DIV increments.
        if to_integer(unsigned(count)) = N / DIV then
            report "PASS: " & integer'image(N) & " clocks produced " &
                   integer'image(N / DIV) & " counts";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected " & integer'image(N / DIV) & " counts, got " &
                   integer'image(to_integer(unsigned(count))) severity error;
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
