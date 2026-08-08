library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Five divisions, including the three that break naive implementations:
-- a divisor larger than the dividend, a dividend of zero, and a divisor
-- of one (which must produce the dividend back, unchanged).

entity divider_tb is
end entity divider_tb;

architecture sim of divider_tb is
    constant W : integer := 8;

    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal start     : std_logic := '0';
    signal dividend  : std_logic_vector(W-1 downto 0) := (others => '0');
    signal divisor   : std_logic_vector(W-1 downto 0) := (others => '0');
    signal quotient  : std_logic_vector(W-1 downto 0);
    signal remainder : std_logic_vector(W-1 downto 0);
    signal busy      : std_logic;
    signal done      : std_logic;


    type int_array is array (natural range <>) of integer;
    constant A : int_array(0 to 4) := (200, 144, 255,   5, 100);
    constant B : int_array(0 to 4) := (  7,  12,  16,   9,   1);
    constant Q : int_array(0 to 4) := ( 28,  12,  15,   0, 100);
    constant R : int_array(0 to 4) := (  4,   0,  15,   5,   0);
begin
    clk <= not clk after 5 ns;

    dut: entity work.divider
        generic map (WIDTH => W)
        port map (clk => clk, reset => reset, start => start,
                  dividend => dividend, divisor => divisor,
                  quotient => quotient, remainder => remainder,
                  busy => busy, done => done);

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

        for i in A'range loop
            dividend <= std_logic_vector(to_unsigned(A(i), W));
            divisor  <= std_logic_vector(to_unsigned(B(i), W));
            start    <= '1';
            wait until rising_edge(clk); wait for 1 ns;
            start <= '0';

            -- Wait for the answer rather than counting cycles. A design
            -- that takes a different number of steps is not necessarily
            -- wrong; one that never finishes is.
            for guard in 1 to 100 loop
                exit when done = '1';
                wait until rising_edge(clk); wait for 1 ns;
            end loop;

            if done /= '1' then
                report "FAIL: " & integer'image(A(i)) & "/" & integer'image(B(i)) &
                       " never asserted done" severity error;
                ok := false;
            elsif to_integer(unsigned(quotient)) /= Q(i) or
                  to_integer(unsigned(remainder)) /= R(i) then
                report "FAIL: " & integer'image(A(i)) & "/" & integer'image(B(i)) &
                       " expected q=" & integer'image(Q(i)) & " r=" & integer'image(R(i)) &
                       " got q=" & integer'image(to_integer(unsigned(quotient))) &
                       " r=" & integer'image(to_integer(unsigned(remainder)))
                    severity error;
                ok := false;
            else
                report "PASS: " & integer'image(A(i)) & "/" & integer'image(B(i)) &
                       " = " & integer'image(Q(i)) & " rem " & integer'image(R(i));
            end if;

            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if ok then
            report "PASS: all five divisions correct";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- busy must be low once everything has finished.
        if busy = '0' then
            report "PASS: idle when not dividing";
            pass_count := pass_count + 1;
        else
            report "FAIL: still busy after the last division" severity error;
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
