library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Rotates the vector (10, 0) — pointing along the x-axis, magnitude 10 —
-- by one SHIFT=0 CORDIC stage (d='1'). Since SHIFT=0 needs no shift at
-- all, this is exact integer arithmetic with zero rounding: no irrational
-- numbers involved yet, so exact-equality checking is fully valid here
-- (unlike most trigonometric computations, which normally need
-- tolerance-based checking).
--
-- Expected: x_out = 10 - 0 = 10, y_out = 0 + 10 = 10. Worth checking by
-- hand against real trig: the new vector (10,10) has magnitude 10*sqrt(2)
-- = 14.14 and angle exactly 45 degrees — precisely the arctan(2^0) = 45
-- degree rotation this stage is supposed to perform, with the expected
-- "gain > 1" side effect (magnitude grew from 10 to 14.14).

entity cordic_stage_tb is
end entity cordic_stage_tb;

architecture sim of cordic_stage_tb is
    signal clk   : std_logic := '0';
    signal d     : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal x_out : std_logic_vector(8 downto 0);
    signal y_out : std_logic_vector(8 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.cordic_stage
        generic map (WIDTH => 8, SHIFT => 0)
        port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x_out, y_out => y_out);

    stim: process
    begin
        x_in <= std_logic_vector(to_signed(10, 8));
        y_in <= std_logic_vector(to_signed(0, 8));
        d    <= '1';
        wait until rising_edge(clk); wait for 1 ns;

        if to_integer(signed(x_out)) = 10 and to_integer(signed(y_out)) = 10 then
            report "PASS: (10,0) rotated to (10,10) — exactly 45 degrees, gain confirmed";
            pass_count <= pass_count + 1;
        else
            report "FAIL: expected (10,10), got (" & integer'image(to_integer(signed(x_out))) &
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
