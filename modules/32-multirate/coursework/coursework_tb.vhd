library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for decim2_poly. Don't edit.
--
-- Four checks. The first two exist because a polyphase filter has two
-- branches and it is entirely possible to build one correctly and the
-- other backwards -- so each branch is excited on its own.
--
--   1. An impulse on an EVEN input index exercises only the E branch.
--      The half-band structure means one non-zero tap, so exactly one
--      output should be non-zero.
--   2. An impulse on an ODD input index exercises only the O branch,
--      and produces the four odd coefficients.
--   3. DC gain is still 1.000. Decimation must not change it.
--   4. y_valid is high exactly one clock in two. A decimator that
--      produces the right values at the wrong rate is not a decimator.
--
-- The alignment between the two branches is what checks 1 and 2 catch
-- together: swap them, or pair an even coefficient with an odd sample
-- from the wrong side, and the output stays smooth and plausible while
-- being a different filter entirely.

entity decim2_poly_tb is
end entity decim2_poly_tb;

architecture sim of decim2_poly_tb is
    constant W : integer := 16;
    constant A : integer := 1000;

    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal x_in    : std_logic_vector(W-1 downto 0) := (others => '0');
    signal y_out   : std_logic_vector(W-1 downto 0);
    signal y_valid : std_logic;

    type int_array is array (natural range <>) of integer;
    -- Decimated impulse responses, computed independently.
    constant EXP_EVEN : int_array(0 to 5) := (0, 0, 497, 0, 0, 0);
    constant EXP_ODD  : int_array(0 to 5) := (-23, 274, 274, -23, 0, 0);
begin

    clk <= not clk after 5 ns;

    dut: entity work.decim2_poly
        generic map (W => W)
        port map (clk => clk, reset => reset,
                  x_in => x_in, y_out => y_out, y_valid => y_valid);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable even_ok, odd_ok, rate_ok : boolean := true;
        variable got : int_array(0 to 5) := (others => 0);
        variable n, gap, last : integer;
        variable stalled : boolean := false;

        -- A testbench must never be able to wait forever. Every loop
        -- below that waits on a DUT signal carries a clock budget, and
        -- exceeding it is reported as a failure rather than silently
        -- spinning.
        --
        -- This is not hypothetical. `harvest` used to be `while k < count`
        -- with no budget, and k only advances when y_valid fires -- so on
        -- the coursework SKELETON, where y_valid never asserts because
        -- the logic is yours to write, it looped until the runner killed
        -- it 180 seconds later. The condition looked bounded and was not.
        -- 60 clocks is ~7x the longest legitimate wait (six outputs at
        -- one per two inputs).
        constant HARVEST_BUDGET : integer := 60;
        constant VALID_BUDGET   : integer := 40;

        -- Collect the next `count` valid outputs.
        procedure harvest(count : integer) is
            variable k     : integer := 0;
            variable clocks : integer := 0;
        begin
            while k < count and clocks < HARVEST_BUDGET loop
                wait until rising_edge(clk); wait for 1 ns;
                clocks := clocks + 1;
                if y_valid = '1' then
                    got(k) := to_integer(signed(y_out));
                    k := k + 1;
                end if;
                x_in <= std_logic_vector(to_signed(0, W));
            end loop;
            if k < count then
                report "FAIL: y_valid asserted " & integer'image(k) & " time(s) in " &
                       integer'image(HARVEST_BUDGET) & " clocks, expected " &
                       integer'image(count) & ". The decimator is producing no " &
                       "outputs -- check that y_valid is driven." severity error;
                stalled := true;
            end if;
        end procedure;

        -- Reset before each test rather than just running zeros through.
        -- The phase after a harvest depends on how many clocks it took,
        -- so "wait a while" does NOT put the design back on a known
        -- phase -- and the odd-phase test below depends entirely on
        -- starting from a known one. Found by modelling; the version
        -- that flushed with zeros silently ran the even test twice and
        -- passed both.
        procedure restart is
        begin
            x_in  <= std_logic_vector(to_signed(0, W));
            reset <= '1';
            for i in 1 to 4 loop
                wait until rising_edge(clk); wait for 1 ns;
            end loop;
            reset <= '0';
            -- No extra clock here. One more edge would consume the even
            -- phase with a zero sample and put the caller's first sample
            -- on the ODD branch -- which is how the two impulse tests
            -- ended up exercising each other's branch. The caller drives
            -- x_in and takes the next edge itself.
        end procedure;
    begin
        restart;

        -- ---- 1: impulse on the even phase --------------------------
        -- Reset leaves the design on the even phase, so the very next
        -- sample is an even one.
        x_in <= std_logic_vector(to_signed(A, W));
        harvest(6);
        for i in 0 to 5 loop
            if got(i) /= EXP_EVEN(i) then even_ok := false; end if;
        end loop;

        if even_ok then
            report "PASS: the even branch is a single tap - half-band, as designed";
            pass_count := pass_count + 1;
        else
            report "FAIL: even-phase impulse gave " & integer'image(got(0)) & " " &
                   integer'image(got(1)) & " " & integer'image(got(2)) & " " &
                   integer'image(got(3)) & ", expected 0 0 497 0" severity error;
            fail_count := fail_count + 1;
        end if;

        restart;

        -- ---- 2: impulse on the odd phase ---------------------------
        -- One clock of zero after a reset puts the impulse on an odd
        -- index, which is the only reason the reset above matters.
        wait until rising_edge(clk); wait for 1 ns;
        x_in <= std_logic_vector(to_signed(A, W));
        harvest(6);
        for i in 0 to 5 loop
            if got(i) /= EXP_ODD(i) then odd_ok := false; end if;
        end loop;

        if odd_ok then
            report "PASS: the odd branch carries the four remaining taps";
            pass_count := pass_count + 1;
        else
            report "FAIL: odd-phase impulse gave " & integer'image(got(0)) & " " &
                   integer'image(got(1)) & " " & integer'image(got(2)) & " " &
                   integer'image(got(3)) & ", expected 0 -23 274 274 - the two " &
                   "branches are misaligned" severity error;
            fail_count := fail_count + 1;
        end if;

        restart;

        -- ---- 3: DC gain unchanged by decimating --------------------
        x_in <= std_logic_vector(to_signed(A, W));
        for i in 1 to 30 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;
        -- Wait for a valid, then read it -- but not forever. Same budget
        -- discipline as harvest: an unfinished design never asserts
        -- y_valid, and without the counter this spun until the runner
        -- killed the simulation.
        n := 0;
        while y_valid /= '1' and n < VALID_BUDGET loop
            wait until rising_edge(clk); wait for 1 ns;
            n := n + 1;
        end loop;

        if y_valid /= '1' then
            report "FAIL: y_valid never asserted within " &
                   integer'image(VALID_BUDGET) & " clocks of a steady DC input"
                   severity error;
            fail_count := fail_count + 1;
        elsif abs(to_integer(signed(y_out)) - A) <= 5 then
            report "PASS: DC gain is still unity after decimation - " &
                   integer'image(to_integer(signed(y_out))) & "/" & integer'image(A);
            pass_count := pass_count + 1;
        else
            report "FAIL: DC gain is " & integer'image(to_integer(signed(y_out))) &
                   "/" & integer'image(A) severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- 4: exactly one output per two inputs ------------------
        last := -1;
        n    := 0;
        for i in 0 to 19 loop
            wait until rising_edge(clk); wait for 1 ns;
            if y_valid = '1' then
                if last >= 0 then
                    gap := i - last;
                    if gap /= 2 then rate_ok := false; end if;
                end if;
                last := i;
                n := n + 1;
            end if;
        end loop;

        if rate_ok and n = 10 then
            report "PASS: 10 outputs from 20 inputs, evenly spaced - decimating by 2";
            pass_count := pass_count + 1;
        else
            report "FAIL: got " & integer'image(n) & " outputs from 20 inputs" &
                   " - the rate is wrong" severity error;
            fail_count := fail_count + 1;
        end if;

        -- A harvest that timed out has already reported why; make sure it
        -- also counts, so the headline verdict can never say PASS after
        -- the DUT produced nothing at all.
        if stalled then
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
