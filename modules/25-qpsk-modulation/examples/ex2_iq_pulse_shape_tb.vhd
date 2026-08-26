library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- No new design file here - this testbench directly reuses
-- fir_generic FROM MODULE 11 (compile modules/11-fir-filters/examples/
-- ex2_fir_generic.vhd alongside this file). This is deliberate: a real
-- project accumulates a library of trusted, reusable blocks over time,
-- and this is the first place in the course pulling a component in from
-- a DIFFERENT module rather than building something new.
--
-- Why pulse shaping matters: transmitting a QPSK signal that jumps
-- instantly between constellation points wastes bandwidth (sharp edges
-- contain high-frequency energy that spills outside your allocated
-- channel). Smoothing the transitions with a lowpass FIR filter (real
-- systems typically use a "raised-cosine" filter; this reuses Module 11's
-- simple [1,2,1] kernel, which does the same JOB even if it isn't the
-- specific shape a real transmitter would use) keeps the signal's energy
-- where it belongs.
--
-- This demonstrates pulse shaping on ONE channel, using pre-chosen I
-- values directly - the coursework connects this to Example 1's actual
-- symbol mapper, adding the Q channel too.

entity iq_pulse_shape_tb is
end entity iq_pulse_shape_tb;

architecture sim of iq_pulse_shape_tb is
    signal clk   : std_logic := '0';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(13 downto 0);  -- fir_generic's default width: 8+3+3 = 14
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    -- a sequence of raw I-channel values, as if from 6 QPSK symbols: +100,-100,-100,+100,+100,-100
    constant inputs   : int_array(0 to 5) := (100, -100, -100, 100, 100, -100);
    constant expected : int_array(0 to 5) := (100, 100, -200, -200, 200, 200);
begin
    clk <= not clk after 5 ns;

    dut: entity work.fir_generic
        generic map (NUM_TAPS => 3, DATA_WIDTH => 8, COEFF_WIDTH => 3)
        port map (clk => clk, x_in => x_in, y_out => y_out);

    stim: process
    begin
        for i in 0 to 5 loop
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
