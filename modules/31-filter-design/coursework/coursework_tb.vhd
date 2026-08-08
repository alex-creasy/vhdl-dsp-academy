library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for lowpass9. Don't edit.
--
-- This one is different from every other testbench in the course, and
-- the difference is the point of the module.
--
-- It does not check the output against a table of expected samples. It
-- MEASURES THE FILTER'S FREQUENCY RESPONSE and checks it against the
-- specification. Any coefficient set meeting the spec passes, including
-- one derived by a different method or a better one -- which is what
-- "designing to a specification" actually means.
--
-- Three frequencies, chosen because each has an exact integer test
-- sequence and needs no sine table:
--
--   DC     drive a constant A. The steady output is A * sum(h).
--   fs/4   drive A, 0, -A, 0, ... which is a cosine sampled four times
--          per cycle. The output's peak is A * |H(fs/4)|.
--   fs/2   drive A, -A, A, -A, ... The steady output is A times the
--          alternating sum of the coefficients.
--
-- Plus symmetry, checked structurally rather than by measurement: a
-- filter with the right magnitude response and the wrong phase passes
-- every amplitude test there is.

entity lowpass9_tb is
end entity lowpass9_tb;

architecture sim of lowpass9_tb is
    constant W : integer := 16;
    constant A : integer := 1000;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(W-1 downto 0) := (others => '0');
    signal y_out : std_logic_vector(W-1 downto 0);
begin

    clk <= not clk after 5 ns;

    dut: entity work.lowpass9
        generic map (W => W, N => 9)
        port map (clk => clk, reset => reset, x_in => x_in, y_out => y_out);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable dc, nyq, peak : integer := 0;
        variable v : integer;
        type imp_t is array (0 to 8) of integer;
        variable imp : imp_t := (others => 0);
        variable sym_ok : boolean := true;

        procedure settle(cycles : integer) is
        begin
            for i in 1 to cycles loop
                wait until rising_edge(clk); wait for 1 ns;
            end loop;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        -- ---- DC gain: must be 1.000, within half a percent ----------
        x_in <= std_logic_vector(to_signed(A, W));
        settle(20);
        dc := to_integer(signed(y_out));
        if abs(dc - A) <= 5 then
            report "PASS: DC gain " & integer'image(dc) & "/" & integer'image(A) &
                   " - within 0.5% of unity";
            pass_count := pass_count + 1;
        else
            report "FAIL: DC gain is " & integer'image(dc) & "/" & integer'image(A) &
                   " - the coefficients do not sum to 32768" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- fs/4: the cutoff, so gain should be about 0.5 ----------
        -- A, 0, -A, 0 is a cosine at exactly a quarter of the sample rate.
        for i in 1 to 40 loop
            case i mod 4 is
                when 1 => x_in <= std_logic_vector(to_signed(A, W));
                when 2 => x_in <= std_logic_vector(to_signed(0, W));
                when 3 => x_in <= std_logic_vector(to_signed(-A, W));
                when others => x_in <= std_logic_vector(to_signed(0, W));
            end case;
            wait until rising_edge(clk); wait for 1 ns;
            if i > 24 then
                v := abs(to_integer(signed(y_out)));
                if v > peak then peak := v; end if;
            end if;
        end loop;

        -- A windowed-sinc's cutoff is the half-AMPLITUDE point, which is
        -- -6 dB rather than the -3 dB an analogue filter would give.
        -- Worth knowing before you conclude your filter is wrong.
        if peak >= 400 and peak <= 600 then
            report "PASS: fs/4 gain " & integer'image(peak) & "/" & integer'image(A) &
                   " - the half-amplitude cutoff, about -6 dB";
            pass_count := pass_count + 1;
        else
            report "FAIL: fs/4 gain is " & integer'image(peak) & "/" &
                   integer'image(A) & ", expected 400..600" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- fs/2: the stopband, at least 20 dB down ----------------
        for i in 1 to 30 loop
            if i mod 2 = 1 then
                x_in <= std_logic_vector(to_signed(A, W));
            else
                x_in <= std_logic_vector(to_signed(-A, W));
            end if;
            wait until rising_edge(clk); wait for 1 ns;
        end loop;
        nyq := abs(to_integer(signed(y_out)));

        if nyq <= 100 then
            report "PASS: fs/2 gain " & integer'image(nyq) & "/" & integer'image(A) &
                   " - at least 20 dB of stopband attenuation";
            pass_count := pass_count + 1;
        else
            report "FAIL: fs/2 gain is " & integer'image(nyq) & "/" &
                   integer'image(A) & " - less than 20 dB down" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- linear phase: the impulse response must read the same
        --      forwards and backwards --------------------------------
        -- Measured, not read out of the source file: an impulse in, and
        -- the nine samples that come out ARE the coefficients scaled.
        -- A filter with the right magnitude response and the wrong phase
        -- passes every amplitude test above, so this is the only check
        -- that catches it.
        x_in <= std_logic_vector(to_signed(0, W));
        settle(20);
        x_in <= std_logic_vector(to_signed(A, W));
        wait until rising_edge(clk); wait for 1 ns;
        x_in <= std_logic_vector(to_signed(0, W));

        for i in 0 to 8 loop
            imp(i) := to_integer(signed(y_out));
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        for i in 0 to 3 loop
            if imp(i) /= imp(8-i) then sym_ok := false; end if;
        end loop;

        if sym_ok then
            report "PASS: the impulse response is symmetric - linear phase";
            pass_count := pass_count + 1;
        else
            report "FAIL: the impulse response is not symmetric, so the phase " &
                   "is not linear - different frequencies are delayed by " &
                   "different amounts" severity error;
            fail_count := fail_count + 1;
        end if;

        -- The impulse response IS the coefficient set, so its sum is the
        -- DC gain again -- measured a second way, independently.
        v := 0;
        for i in 0 to 8 loop
            v := v + imp(i);
        end loop;
        if abs(v - A) <= 5 then
            report "PASS: the impulse response sums to the DC gain - " &
                   integer'image(v) & "/" & integer'image(A);
            pass_count := pass_count + 1;
        else
            report "FAIL: impulse response sums to " & integer'image(v) &
                   ", but DC gain measured " & integer'image(dc) severity error;
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" &
                   integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " &
                   integer'image(pass_count) & " passing" severity error;
        end if;
        std.env.stop;
        wait;
    end process;

end architecture sim;
