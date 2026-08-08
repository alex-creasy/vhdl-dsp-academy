library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- With PHASE_WIDTH=8 and phase_inc=16, the top-4-bit LUT index advances
-- by exactly 1 every cycle (16 = 2^4, landing exactly on a table-index
-- boundary) - a full 16-step sine cycle, then wraps back to the start.

entity dds_sine_gen_tb is
end entity dds_sine_gen_tb;

architecture sim of dds_sine_gen_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal phase_inc : std_logic_vector(7 downto 0) := (others => '0');
    signal sine_out  : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    constant expected : int_array(0 to 16) := (
        0, 38, 71, 92, 100, 92, 71, 38, 0, -38, -71, -92, -100, -92, -71, -38, 0
        -- the 17th value (index 16) is the wraparound back to LUT[0]
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.dds_sine_gen
        generic map (PHASE_WIDTH => 8)
        port map (clk => clk, reset => reset, phase_inc => phase_inc, sine_out => sine_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';
        phase_inc <= std_logic_vector(to_unsigned(16, 8));

        -- immediately after reset, phase_acc is still 0 (no edge has advanced it yet)
        if to_integer(signed(sine_out)) = expected(0) then
            report "PASS: initial state  sine_out=" & integer'image(to_integer(signed(sine_out)));
            pass_count <= pass_count + 1;
        else
            report "FAIL: initial state  expected=" & integer'image(expected(0)) &
                   " got=" & integer'image(to_integer(signed(sine_out)))
                severity error;
            fail_count <= fail_count + 1;
        end if;

        for i in 1 to 16 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(signed(sine_out)) = expected(i) then
                report "PASS: step " & integer'image(i) & "  sine_out=" & integer'image(to_integer(signed(sine_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: step " & integer'image(i) & "  expected=" & integer'image(expected(i)) &
                       " got=" & integer'image(to_integer(signed(sine_out)))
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
