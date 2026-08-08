library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for shared_fir_stream.
--
-- Three properties, in increasing order of how much they'd hurt to get
-- wrong:
--
--   1. y_valid is a one-clock strobe, exactly 5 clocks apart. That is
--      the cost of sharing one multiplier three ways, made visible.
--   2. The results are right.
--   3. The results are right for a WINDOW, not a smear. This is the one
--      that matters: if the wrapper let its window keep shifting while
--      the shared datapath walked it, each tap would come from a
--      different window. The arithmetic would still look plausible.
--
-- Driving a ramp is what catches (3). With x_in = 1, 2, 3, ... every
-- result differs from the last by exactly 20 -- the window advances 5
-- samples between passes and the kernel's DC gain is 4. A smeared
-- window gives a sequence that is still monotonic, still smooth, and
-- has the wrong spacing.

entity shared_fir_stream_tb is
end entity shared_fir_stream_tb;

architecture sim of shared_fir_stream_tb is
    constant DW : integer := 8;
    constant AW : integer := 16;

    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal x_in    : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal y_out   : std_logic_vector(AW-1 downto 0);
    signal y_valid : std_logic;

    -- From the cycle-accurate model. The first valid carries the
    -- register's initial value -- no pass has completed yet -- so the
    -- checks start at the second.
    type int_array is array (natural range <>) of integer;
    constant EXPECT : int_array(0 to 7) := (16, 36, 56, 76, 96, 116, 136, 156);
begin

    clk <= not clk after 5 ns;

    dut: entity work.shared_fir_stream
        generic map (DATA_WIDTH => DW, ACC_WIDTH => AW)
        port map (clk => clk, reset => reset, x_in => x_in,
                  y_out => y_out, y_valid => y_valid);

    stim: process
        variable seen      : integer := 0;   -- valids observed so far
        variable last_at   : integer := -1;
        variable gap_ok    : boolean := true;
        variable width_ok  : boolean := true;
        variable value_ok  : boolean := true;
        variable prev_v    : std_logic := '0';
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 0 to 44 loop
            x_in <= std_logic_vector(to_signed(i + 1, DW));
            wait until rising_edge(clk); wait for 1 ns;

            if y_valid = '1' then
                if prev_v = '1' then width_ok := false; end if;

                if last_at >= 0 and (i - last_at) /= 5 then
                    report "FAIL: valids " & integer'image(i - last_at) &
                           " clocks apart, expected 5" severity error;
                    gap_ok := false;
                end if;
                last_at := i;

                -- Skip the first: no pass has completed, so what's in the
                -- register is its initial value, not a result.
                if seen > 0 and seen <= EXPECT'high + 1 then
                    if to_integer(signed(y_out)) /= EXPECT(seen - 1) then
                        report "FAIL: result " & integer'image(seen) & " = " &
                               integer'image(to_integer(signed(y_out))) &
                               ", expected " & integer'image(EXPECT(seen - 1))
                            severity error;
                        value_ok := false;
                    end if;
                end if;
                seen := seen + 1;
            end if;
            prev_v := y_valid;
        end loop;

        if width_ok then
            report "PASS: y_valid is a one-clock strobe";
            pass_count := pass_count + 1;
        else
            report "FAIL: y_valid was high on consecutive clocks" severity error;
            fail_count := fail_count + 1;
        end if;

        if gap_ok then
            report "PASS: one result every 5 clocks — the cost of sharing";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if value_ok then
            report "PASS: all 8 results match the held-window reference";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if seen = 9 then
            report "PASS: 9 results in 45 clocks — 45/5, as advertised";
            pass_count := pass_count + 1;
        else
            report "FAIL: " & integer'image(seen) &
                   " results in 45 clocks, expected 9" severity error;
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
