library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for tick_gen. Don't edit.
--
-- Three properties, and the third is the one that matters in practice:
--   1. tick is high for exactly one clock at a time
--   2. consecutive ticks are exactly DIV clocks apart
--   3. over a long run the TOTAL is right
--
-- A design that is off by one still ticks, still looks periodic, and
-- fails (2) and (3) by a few percent -- which on a 100 MHz part is the
-- difference between 1.000 kHz and 1.042 kHz, invisible on a waveform
-- and obvious in a data rate six months later.

entity tick_gen_tb is
end entity tick_gen_tb;

architecture sim of tick_gen_tb is
    constant DIV : integer := 8;
    constant N   : integer := 200;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal tick  : std_logic;

begin
    clk <= not clk after 5 ns;

    dut: entity work.tick_gen
        generic map (DIV => DIV)
        port map (clk => clk, reset => reset, tick => tick);

    stim: process
        variable total     : integer := 0;
        variable last_at   : integer := -1;
        variable gap_ok    : boolean := true;
        variable width_ok  : boolean := true;
        variable prev_tick : std_logic := '0';
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 0 to N-1 loop
            wait until rising_edge(clk); wait for 1 ns;

            if tick = '1' then
                total := total + 1;

                -- Never two in a row: that would be a level, not a strobe.
                if prev_tick = '1' then width_ok := false; end if;

                if last_at >= 0 and (i - last_at) /= DIV then
                    report "FAIL: gap of " & integer'image(i - last_at) &
                           " clocks between ticks, expected " & integer'image(DIV)
                        severity error;
                    gap_ok := false;
                end if;
                last_at := i;
            end if;
            prev_tick := tick;
        end loop;

        if width_ok then
            report "PASS: tick is a one-clock strobe";
            pass_count := pass_count + 1;
        else
            report "FAIL: tick was high on consecutive clocks" severity error;
            fail_count := fail_count + 1;
        end if;

        if gap_ok then
            report "PASS: ticks are exactly " & integer'image(DIV) & " clocks apart";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- N clocks at one tick in DIV, allowing one either side for
        -- where the run happens to start and stop.
        if total >= (N / DIV) - 1 and total <= (N / DIV) + 1 then
            report "PASS: " & integer'image(total) & " ticks in " &
                   integer'image(N) & " clocks";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected about " & integer'image(N / DIV) &
                   " ticks, got " & integer'image(total) severity error;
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
