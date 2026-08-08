library ieee;
use ieee.std_logic_1164.all;

-- Checks 3 full periods (24 cycles, PERIOD=8, DUTY=3): pwm_out should be
-- high for exactly the first 3 cycles of every 8-cycle period, low for
-- the remaining 5 - verified cycle by cycle against (cycle mod PERIOD) <
-- DUTY.

entity pwm_basic_tb is
end entity pwm_basic_tb;

architecture sim of pwm_basic_tb is
    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal pwm_out : std_logic;
    signal pass_count, fail_count : integer := 0;

    constant PERIOD : integer := 8;
    constant DUTY   : integer := 3;
begin
    clk <= not clk after 5 ns;

    dut: entity work.pwm_basic
        generic map (PERIOD => PERIOD, DUTY => DUTY)
        port map (clk => clk, reset => reset, pwm_out => pwm_out);

    stim: process
        variable expected : std_logic;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 0 to 23 loop
            wait until rising_edge(clk); wait for 1 ns;
            -- counter was forced to 0 by reset at the edge BEFORE this loop
            -- started, then increments once per loop iteration from there -
            -- so the counter value visible at iteration i is (i+1) mod PERIOD,
            -- not i mod PERIOD.
            if ((i + 1) mod PERIOD) < DUTY then
                expected := '1';
            else
                expected := '0';
            end if;
            if pwm_out = expected then
                pass_count <= pass_count + 1;
            else
                report "FAIL: cycle " & integer'image(i) & " expected=" & std_logic'image(expected) &
                       " got=" & std_logic'image(pwm_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "PASS: all 24 cycles across 3 periods matched DUTY/PERIOD=3/8";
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
