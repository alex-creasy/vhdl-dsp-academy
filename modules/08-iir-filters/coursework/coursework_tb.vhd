library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity iir_accum_saturate_tb is
end entity iir_accum_saturate_tb;

architecture sim of iir_accum_saturate_tb is
    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.iir_accum_saturate
        generic map (DATA_WIDTH => 8)
        port map (clk => clk, reset => reset, x_in => x_in, y_out => y_out);

    stim: process
        procedure check(expected : integer; msg : string) is
        begin
            if to_integer(signed(y_out)) = expected then
                report "PASS: " & msg & "  y=" & integer'image(to_integer(signed(y_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected) &
                       " got=" & integer'image(to_integer(signed(y_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        check(0, "after reset");
        reset <= '0';

        x_in <= std_logic_vector(to_signed(50, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(50, "0+50=50, in range");

        x_in <= std_logic_vector(to_signed(50, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(100, "50+50=100, in range");

        x_in <= std_logic_vector(to_signed(50, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(127, "100+50=150, saturates to 127");

        x_in <= std_logic_vector(to_signed(50, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(127, "127+50=177, still saturated at 127");

        -- Three steps of -100, not one of -200.
        --
        -- to_signed(-200, 8) does not fit. An 8-bit signed value spans
        -- -128..127, so VHDL wrapped it silently to +56 and the design
        -- received the OPPOSITE SIGN: the accumulator stayed pinned at
        -- 127 and this check failed against a perfectly correct design.
        -- The coursework was marking a right answer wrong, which is the
        -- worst way for a test to be broken -- the learner has no reason
        -- to suspect the test.
        --
        -- Found the first time the reference solution was ever run
        -- against this testbench. Nothing had compiled it before.
        x_in <= std_logic_vector(to_signed(-100, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(27, "127-100=27, leaves saturation the moment it can");

        x_in <= std_logic_vector(to_signed(-100, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(-73, "27-100=-73, ordinary arithmetic again");

        x_in <= std_logic_vector(to_signed(-100, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(-128, "-73-100=-173, saturates to -128");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
