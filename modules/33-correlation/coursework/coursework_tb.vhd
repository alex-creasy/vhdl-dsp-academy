library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for barker_correlator. Don't edit.
--
-- Three streams, and together they check the three things a detector
-- has to do rather than just one:
--
--   1. FIND IT.       The clean code must peak at exactly 7, and the
--                     sidelobes must never exceed 1 in magnitude. That
--                     ratio is the entire reason for using a Barker
--                     code instead of an arbitrary pattern.
--
--   2. STILL FIND IT. One symbol corrupted drops the peak to 5, and it
--                     must still detect. A design that tests for
--                     equality with 7 passes check 1 and fails here --
--                     and would fail on the first real signal, since
--                     real samples are never exactly +/-1.
--
--   3. NOT FIND IT.   A different 7-symbol code must never cross the
--                     threshold. A detector that always fires is not a
--                     detector, and check 1 alone cannot tell the
--                     difference.
--
-- Every expected number here was computed from the code's
-- autocorrelation, not from running this design.

entity barker_correlator_tb is
end entity barker_correlator_tb;

architecture sim of barker_correlator_tb is
    constant W : integer := 8;

    signal clk    : std_logic := '0';
    signal reset  : std_logic := '1';
    signal x_in   : std_logic_vector(W-1 downto 0) := (others => '0');
    signal corr   : std_logic_vector(W+3 downto 0);
    signal detect : std_logic;

    type int_array is array (natural range <>) of integer;
    constant BARKER : int_array(0 to 6) := ( 1,  1,  1, -1, -1,  1, -1);
    constant BROKEN : int_array(0 to 6) := ( 1,  1,  1, -1,  1,  1, -1);  -- one flipped
    constant OTHER  : int_array(0 to 6) := (-1,  1, -1,  1, -1,  1, -1);  -- a different code
begin

    clk <= not clk after 5 ns;

    dut: entity work.barker_correlator
        generic map (W => W, N => 7)
        port map (clk => clk, reset => reset,
                  x_in => x_in, corr => corr, detect => detect);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable peak, hits, worst_side : integer;
        variable v : integer;

        -- Push a code through, surrounded by silence, and report the
        -- peak correlation, how many times detect fired, and the
        -- largest sidelobe.
        procedure drive(code : int_array; peak_o, hits_o, side_o : out integer) is
            variable pk, h, sd : integer := 0;
            variable val : integer;
        begin
            pk := -9999; h := 0; sd := 0;
            reset <= '1';
            x_in  <= std_logic_vector(to_signed(0, W));
            for i in 1 to 4 loop
                wait until rising_edge(clk); wait for 1 ns;
            end loop;
            reset <= '0';

            for i in 0 to 18 loop
                if i >= 4 and i <= 10 then
                    x_in <= std_logic_vector(to_signed(code(i-4), W));
                else
                    x_in <= std_logic_vector(to_signed(0, W));
                end if;
                wait until rising_edge(clk); wait for 1 ns;
                val := to_integer(signed(corr));
                if val > pk then pk := val; end if;
                if detect = '1' then h := h + 1; end if;
            end loop;

            peak_o := pk; hits_o := h; side_o := sd;
        end procedure;

        -- The sidelobe check needs the peak known first, so it is a
        -- second pass over the same stimulus.
        procedure sidelobes(code : int_array; pk : integer; side_o : out integer) is
            variable sd, val : integer := 0;
        begin
            sd := 0;
            reset <= '1';
            x_in  <= std_logic_vector(to_signed(0, W));
            for i in 1 to 4 loop
                wait until rising_edge(clk); wait for 1 ns;
            end loop;
            reset <= '0';

            for i in 0 to 18 loop
                if i >= 4 and i <= 10 then
                    x_in <= std_logic_vector(to_signed(code(i-4), W));
                else
                    x_in <= std_logic_vector(to_signed(0, W));
                end if;
                wait until rising_edge(clk); wait for 1 ns;
                val := to_integer(signed(corr));
                if val /= pk and abs(val) > sd then sd := abs(val); end if;
            end loop;
            side_o := sd;
        end procedure;
    begin
        -- ---- 1: the clean code -------------------------------------
        drive(BARKER, peak, hits, worst_side);
        sidelobes(BARKER, 7, worst_side);

        if peak = 7 then
            report "PASS: the clean code correlates to exactly 7";
            pass_count := pass_count + 1;
        else
            report "FAIL: peak is " & integer'image(peak) & ", expected 7" severity error;
            fail_count := fail_count + 1;
        end if;

        if worst_side <= 1 then
            report "PASS: every sidelobe is 0 or -1 - the Barker property";
            pass_count := pass_count + 1;
        else
            report "FAIL: largest sidelobe is " & integer'image(worst_side) &
                   ", expected no more than 1 - check the coefficients are the " &
                   "code REVERSED" severity error;
            fail_count := fail_count + 1;
        end if;

        if hits = 1 then
            report "PASS: detect fired exactly once";
            pass_count := pass_count + 1;
        else
            report "FAIL: detect fired " & integer'image(hits) &
                   " times, expected once" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- 2: one symbol corrupted -------------------------------
        drive(BROKEN, peak, hits, worst_side);
        if peak = 5 and hits = 1 then
            report "PASS: still detected with one symbol wrong - peak 5 of 7";
            pass_count := pass_count + 1;
        else
            report "FAIL: corrupted code gave peak " & integer'image(peak) &
                   " and " & integer'image(hits) & " detections, expected 5 and 1" &
                   " - is the threshold an equality rather than a comparison?"
                severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- 3: a different code must NOT fire ---------------------
        drive(OTHER, peak, hits, worst_side);
        if peak <= 3 and hits = 0 then
            report "PASS: a different code never crosses the threshold - peak " &
                   integer'image(peak);
            pass_count := pass_count + 1;
        else
            report "FAIL: a different code gave peak " & integer'image(peak) &
                   " and fired " & integer'image(hits) & " times - a detector " &
                   "that always fires is not a detector" severity error;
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
