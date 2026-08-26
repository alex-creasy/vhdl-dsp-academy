library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Rotates (100, 0) through both stages. Since this is a 2-stage PIPELINE
-- (exactly Module 10's pipelining lesson, applied here), the result takes
-- 2 clock edges to fully propagate - same latency reasoning as Module 10's
-- MAC testbench.
--
-- Expected: (50, 150) after 2 edges. Cross-check against real trigonometry:
-- combined rotation = arctan(1) + arctan(0.5) = 45 + 26.565 = 71.565 deg;
-- combined gain = (1/cos 45) * (1/cos 26.565) = 1.4142 * 1.1180 = 1.581.
-- Magnitude: sqrt(50^2 + 150^2) = sqrt(25000) = 158.11 ~= 100 * 1.581. Angle:
-- arctan(150/50) = arctan(3) = 71.565 degrees EXACTLY. Both check out -
-- and because both right-shifts here happen to divide evenly (no
-- truncation), this result is exact, not just approximately close.

entity cordic_2stage_tb is
end entity cordic_2stage_tb;

architecture sim of cordic_2stage_tb is
    signal clk   : std_logic := '0';
    signal d     : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal x_out : std_logic_vector(9 downto 0);
    signal y_out : std_logic_vector(9 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.cordic_2stage
        port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x_out, y_out => y_out);

    stim: process
    begin
        x_in <= std_logic_vector(to_signed(100, 8));
        y_in <= std_logic_vector(to_signed(0, 8));
        d    <= '1';

        wait until rising_edge(clk); wait for 1 ns;  -- stage 0 only has updated so far
        wait until rising_edge(clk); wait for 1 ns;  -- now stage 1 has the result

        if to_integer(signed(x_out)) = 50 and to_integer(signed(y_out)) = 150 then
            report "PASS: (100,0) rotated ~71.6 degrees to (50,150), magnitude/angle match theory";
            pass_count <= pass_count + 1;
        else
            report "FAIL: expected (50,150), got (" & integer'image(to_integer(signed(x_out))) &
                   "," & integer'image(to_integer(signed(y_out))) & ")"
                severity error;
            fail_count <= fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
