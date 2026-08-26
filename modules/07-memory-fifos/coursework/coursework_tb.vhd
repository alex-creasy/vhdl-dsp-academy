library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for the FIFO. Don't edit.
--
-- Four things get checked, in the order they tend to break:
--   1. it fills, and says so
--   2. a write to a full FIFO is dropped rather than corrupting data
--   3. what comes out is what went in, in order
--   4. a simultaneous read and write leaves the occupancy alone
--
-- (4) is the one that catches the two-separate-if-statements bug, and it
-- is invisible in normal use until the FIFO has been running long enough
-- for the drift to matter.

entity fifo_tb is
end entity fifo_tb;

architecture sim of fifo_tb is
    constant DW    : integer := 8;
    constant DL    : integer := 3;
    constant DEPTH : integer := 2**DL;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal wr_en : std_logic := '0';
    signal din   : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal rd_en : std_logic := '0';
    signal dout  : std_logic_vector(DW-1 downto 0);
    signal full  : std_logic;
    signal empty : std_logic;
    signal count : std_logic_vector(DL downto 0);

begin
    clk <= not clk after 5 ns;

    dut: entity work.fifo
        generic map (DATA_WIDTH => DW, DEPTH_LOG2 => DL)
        port map (clk => clk, reset => reset,
                  wr_en => wr_en, din => din,
                  rd_en => rd_en, dout => dout,
                  full => full, empty => empty, count => count);

    stim: process
        variable ok : boolean;
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        -- ---- reset ----
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        if empty = '1' and full = '0' and to_integer(unsigned(count)) = 0 then
            report "PASS: empty after reset";
            pass_count := pass_count + 1;
        else
            report "FAIL: after reset expected empty=1 full=0 count=0" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- fill it ----
        for i in 1 to DEPTH loop
            din   <= std_logic_vector(to_unsigned(i, DW));
            wr_en <= '1';
            wait until rising_edge(clk); wait for 1 ns;
        end loop;
        wr_en <= '0';

        if full = '1' and to_integer(unsigned(count)) = DEPTH then
            report "PASS: full after " & integer'image(DEPTH) & " writes";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected full=1 count=" & integer'image(DEPTH) &
                   " got full=" & std_logic'image(full) & " count=" &
                   integer'image(to_integer(unsigned(count))) severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- a write while full must be dropped ----
        din   <= std_logic_vector(to_unsigned(99, DW));
        wr_en <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        wr_en <= '0';

        if to_integer(unsigned(count)) = DEPTH then
            report "PASS: write while full was dropped";
            pass_count := pass_count + 1;
        else
            report "FAIL: count changed on a write to a full FIFO: " &
                   integer'image(to_integer(unsigned(count))) severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- drain it, checking order ----
        rd_en <= '1';
        ok := true;
        for i in 1 to DEPTH loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(unsigned(dout)) /= i then
                report "FAIL: read " & integer'image(i) & " expected=" &
                       integer'image(i) & " got=" &
                       integer'image(to_integer(unsigned(dout))) severity error;
                ok := false;
            end if;
        end loop;
        rd_en <= '0';

        if ok then
            report "PASS: all " & integer'image(DEPTH) & " values came back in order";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if empty = '1' and to_integer(unsigned(count)) = 0 then
            report "PASS: empty after draining";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected empty=1 count=0 after draining" severity error;
            fail_count := fail_count + 1;
        end if;

        -- ---- simultaneous read and write ----
        -- Put two items in, then read and write on the same edge. The
        -- occupancy must not move. Separate +1 and -1 statements make it
        -- drift here and nowhere else.
        for i in 1 to 2 loop
            din   <= std_logic_vector(to_unsigned(40 + i, DW));
            wr_en <= '1';
            wait until rising_edge(clk); wait for 1 ns;
        end loop;
        wr_en <= '0';

        din   <= std_logic_vector(to_unsigned(77, DW));
        wr_en <= '1';
        rd_en <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        wr_en <= '0';
        rd_en <= '0';

        if to_integer(unsigned(count)) = 2 then
            report "PASS: simultaneous read+write left the count alone";
            pass_count := pass_count + 1;
        else
            report "FAIL: simultaneous read+write moved the count to " &
                   integer'image(to_integer(unsigned(count))) &
                   " (expected 2)" severity error;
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
