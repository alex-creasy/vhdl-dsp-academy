library ieee;
use ieee.std_logic_1164.all;

-- new_duty changes from 2 to 5 starting at cycle 3 -- well BEFORE the
-- counter's own wraparound, which (per a cycle-accurate model of this
-- exact design) doesn't happen until cycle 7. The expected trace below
-- confirms the current period finishes out completely unaffected (still
-- duty=2 all the way through cycle 6), and only from cycle 7 onward -
-- exactly at the wraparound - does the new duty=5 actually take effect.
-- No runt pulse, no glitch, despite the value having changed 4 cycles
-- earlier.

entity pwm_glitchless_tb is
end entity pwm_glitchless_tb;

architecture sim of pwm_glitchless_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal new_duty : std_logic_vector(3 downto 0) := "0010";  -- 2
    signal pwm_out  : std_logic;
    signal pass_count, fail_count : integer := 0;

    type bit_array is array (natural range <>) of std_logic;
    constant expected : bit_array(0 to 23) := (
        '1','0','0','0','0','0','0','1',
        '1','1','1','1','0','0','0','1',
        '1','1','1','1','0','0','0','1'
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.pwm_glitchless
        generic map (PERIOD => 8)
        port map (clk => clk, reset => reset, new_duty => new_duty, pwm_out => pwm_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 0 to 23 loop
            if i >= 3 then
                new_duty <= "0101";   -- 5 -- changed well before the wraparound at cycle 7
            end if;
            wait until rising_edge(clk); wait for 1 ns;
            if pwm_out = expected(i) then
                pass_count <= pass_count + 1;
            else
                report "FAIL: cycle " & integer'image(i) & " expected=" & std_logic'image(expected(i)) &
                       " got=" & std_logic'image(pwm_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "PASS: no glitch — current period finished at the OLD duty, new duty only took effect at the wraparound";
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
