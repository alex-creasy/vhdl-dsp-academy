library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Same verification strategy as Example 2's testbench: an impulse's
-- response IS the coefficient sequence. Two impulses (heights 1 and 2)
-- confirm both correctness and linear scaling.

entity fir5_triangular_tb is
end entity fir5_triangular_tb;

architecture sim of fir5_triangular_tb is
    signal clk   : std_logic := '0';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(15 downto 0);  -- DATA_WIDTH+COEFF_WIDTH+NUM_TAPS = 8+3+5 = 16
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    constant inputs   : int_array(0 to 11) := (1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0);
    constant expected : int_array(0 to 11) := (1, 2, 3, 2, 1, 0, 2, 4, 6, 4, 2, 0);
begin
    clk <= not clk after 5 ns;

    dut: entity work.fir5_triangular
        generic map (NUM_TAPS => 5, DATA_WIDTH => 8, COEFF_WIDTH => 3)
        port map (clk => clk, x_in => x_in, y_out => y_out);

    stim: process
    begin
        for i in 0 to 11 loop
            x_in <= std_logic_vector(to_signed(inputs(i), 8));
            wait until rising_edge(clk); wait for 1 ns;

            if to_integer(signed(y_out)) = expected(i) then
                report "PASS: edge " & integer'image(i+1) & "  y_out=" & integer'image(to_integer(signed(y_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: edge " & integer'image(i+1) & "  expected=" & integer'image(expected(i)) &
                       " got=" & integer'image(to_integer(signed(y_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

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
