library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Checks duty_out immediately after each of the first 10 period
-- boundaries: it should count 1,2,3,4,5,6,7,8 (hitting PERIOD and
-- flipping direction), then 7,6 (confirming the bounce actually reverses
-- rather than continuing to climb or wrapping around to 0 directly).

entity pwm_breathe_coursework_tb is
end entity pwm_breathe_coursework_tb;

architecture sim of pwm_breathe_coursework_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal pwm_out  : std_logic;
    signal duty_out : std_logic_vector(3 downto 0);
    signal pass_count, fail_count : integer := 0;

    constant PERIOD : integer := 8;
    type int_array is array (natural range <>) of integer;
    -- expected duty_out sampled right after each of the first 10 wraps
    constant expected : int_array(0 to 9) := (1, 2, 3, 4, 5, 6, 7, 8, 7, 6);
begin
    clk <= not clk after 5 ns;

    dut: entity work.pwm_breathe_coursework
        generic map (PERIOD => PERIOD)
        port map (clk => clk, reset => reset, pwm_out => pwm_out, duty_out => duty_out);

    stim: process
        variable got : integer;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for w in 0 to 9 loop
            for i in 0 to PERIOD - 1 loop
                wait until rising_edge(clk); wait for 1 ns;
            end loop;
            got := to_integer(unsigned(duty_out));
            if got = expected(w) then
                report "PASS: after wrap " & integer'image(w + 1) & ", duty_out=" & integer'image(got);
                pass_count <= pass_count + 1;
            else
                report "FAIL: after wrap " & integer'image(w + 1) & " expected duty_out=" &
                       integer'image(expected(w)) & " got=" & integer'image(got)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "PASS: duty ramps 1..8 then bounces back down — the breathing pattern is correct";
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
