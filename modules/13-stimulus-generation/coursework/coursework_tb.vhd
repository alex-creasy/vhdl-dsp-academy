library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Expected values derived by combining the two INDEPENDENTLY verified
-- sequences from Example 1 (sine: 0,38,71,92,...) and Example 2
-- (LFSR: 8,12,14,15,...), tracked cycle by cycle:
--   edge 2: sine=38, lfsr=12 -> noise=12-8=4  -> combined=42
--   edge 3: sine=71, lfsr=14 -> noise=14-8=6  -> combined=77
--   edge 4: sine=92, lfsr=15 -> noise=15-8=7  -> combined=99

entity noisy_sine_gen_tb is
end entity noisy_sine_gen_tb;

architecture sim of noisy_sine_gen_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal phase_inc : std_logic_vector(7 downto 0) := (others => '0');
    signal noisy_out : std_logic_vector(8 downto 0);
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    constant expected : int_array(0 to 2) := (42, 77, 99);
begin
    clk <= not clk after 5 ns;

    dut: entity work.noisy_sine_gen
        port map (clk => clk, reset => reset, phase_inc => phase_inc, noisy_out => noisy_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';
        phase_inc <= std_logic_vector(to_unsigned(16, 8));

        for i in 0 to 2 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(signed(noisy_out)) = expected(i) then
                report "PASS: edge " & integer'image(i+2) & "  noisy_out=" & integer'image(to_integer(signed(noisy_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: edge " & integer'image(i+2) & "  expected=" & integer'image(expected(i)) &
                       " got=" & integer'image(to_integer(signed(noisy_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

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
