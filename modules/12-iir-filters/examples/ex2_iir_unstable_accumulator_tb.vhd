library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Confirms the growth AND the wraparound explicitly - this is checking
-- that the "bad" behaviour happens exactly where predicted, not just
-- vaguely confirming "it's broken somehow."

entity iir_unstable_accumulator_tb is
end entity iir_unstable_accumulator_tb;

architecture sim of iir_unstable_accumulator_tb is
    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(4 downto 0) := (others => '0');
    signal y_out : std_logic_vector(4 downto 0);
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    -- 5-bit signed range is -16..15. Feeding a constant x=5: 5,10,15 stay
    -- in range; the 4th step (15+5=20) overflows and wraps to 20-32=-12.
    constant expected : int_array(0 to 4) := (5, 10, 15, -12, -7);
begin
    clk <= not clk after 5 ns;

    dut: entity work.iir_unstable_accumulator
        generic map (DATA_WIDTH => 5)
        port map (clk => clk, reset => reset, x_in => x_in, y_out => y_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';
        x_in  <= std_logic_vector(to_signed(5, 5));

        for i in 0 to 4 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(signed(y_out)) = expected(i) then
                report "PASS: step " & integer'image(i+1) & "  y=" & integer'image(to_integer(signed(y_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: step " & integer'image(i+1) & "  expected=" & integer'image(expected(i)) &
                       " got=" & integer'image(to_integer(signed(y_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ") -- growth AND wraparound both confirmed" severity note;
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
