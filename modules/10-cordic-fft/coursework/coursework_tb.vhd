library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- 3-stage pipeline: result takes 3 clock edges to fully propagate.
-- Expected (13, 162) — see the coursework spec for why this doesn't land
-- exactly on the "ideal" trig prediction (truncation in the shift-by-2 stage).

entity cordic_3stage_tb is
end entity cordic_3stage_tb;

architecture sim of cordic_3stage_tb is
    signal clk   : std_logic := '0';
    signal d     : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal x_out : std_logic_vector(10 downto 0);
    signal y_out : std_logic_vector(10 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.cordic_3stage
        port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x_out, y_out => y_out);

    stim: process
    begin
        x_in <= std_logic_vector(to_signed(100, 8));
        y_in <= std_logic_vector(to_signed(0, 8));
        d    <= '1';

        wait until rising_edge(clk); wait for 1 ns;  -- stage 0 updated
        wait until rising_edge(clk); wait for 1 ns;  -- stage 1 updated
        wait until rising_edge(clk); wait for 1 ns;  -- stage 2 updated — result ready

        if to_integer(signed(x_out)) = 13 and to_integer(signed(y_out)) = 162 then
            report "PASS: (100,0) rotated through 3 stages to (13,162)";
            pass_count <= pass_count + 1;
        else
            report "FAIL: expected (13,162), got (" & integer'image(to_integer(signed(x_out))) &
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
