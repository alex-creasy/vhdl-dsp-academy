library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for isqrt. Don't edit.
--
-- Seven inputs, chosen to cover the cases that break a first attempt:
-- zero, one, a perfect square, a value just below one, the largest
-- 16-bit value (whose root is the largest 8-bit value), and two
-- arbitrary numbers whose roots you would have to work out.

entity isqrt_tb is
end entity isqrt_tb;

architecture sim of isqrt_tb is
    constant W : integer := 16;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal start : std_logic := '0';
    signal x     : std_logic_vector(W-1 downto 0) := (others => '0');
    signal root  : std_logic_vector(W/2-1 downto 0);
    signal busy  : std_logic;
    signal done  : std_logic;


    type int_array is array (natural range <>) of integer;
    -- Named X_IN/ROOT_EXP, not X/S. VHDL identifiers are CASE-INSENSITIVE,
    -- so `constant X` and the `signal x` above are the same name -- the
    -- file did not analyse at all ("'x' is already declared in this
    -- region"), and every later error was fallout from X_IN(i) resolving to
    -- the std_logic_vector instead of the table.
    constant X_IN     : int_array(0 to 6) := (0, 1, 144, 255, 1000, 65535, 9999);
    constant ROOT_EXP : int_array(0 to 6) := (0, 1,  12,  15,   31,   255,   99);
begin
    clk <= not clk after 5 ns;

    dut: entity work.isqrt
        generic map (WIDTH => W)
        port map (clk => clk, reset => reset, start => start,
                  x => x, root => root, busy => busy, done => done);

    stim: process
        variable ok : boolean := true;
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        for i in X_IN'range loop
            x     <= std_logic_vector(to_unsigned(X_IN(i), W));
            start <= '1';
            wait until rising_edge(clk); wait for 1 ns;
            start <= '0';

            for guard in 1 to 100 loop
                exit when done = '1';
                wait until rising_edge(clk); wait for 1 ns;
            end loop;

            if done /= '1' then
                report "FAIL: sqrt(" & integer'image(X_IN(i)) & ") never finished"
                    severity error;
                ok := false;
            elsif to_integer(unsigned(root)) /= ROOT_EXP(i) then
                report "FAIL: sqrt(" & integer'image(X_IN(i)) & ") expected " &
                       integer'image(ROOT_EXP(i)) & " got " &
                       integer'image(to_integer(unsigned(root))) severity error;
                ok := false;
            else
                report "PASS: sqrt(" & integer'image(X_IN(i)) & ") = " &
                       integer'image(ROOT_EXP(i));
            end if;

            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if ok then
            report "PASS: all seven roots correct";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if busy = '0' then
            report "PASS: idle once finished";
            pass_count := pass_count + 1;
        else
            report "FAIL: still busy at the end" severity error;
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
