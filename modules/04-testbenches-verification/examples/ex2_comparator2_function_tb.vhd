library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Same exhaustive test as Example 1, refactored to use a "golden model" —
-- an independent reference implementation (here, three small pure
-- functions) that computes the expected result, rather than repeating the
-- comparison logic inline. This scales much better once expected-value
-- logic gets more complex than a one-line if/else, and keeps the
-- "what should happen" logic clearly separated from "drive and check."

entity comparator2_function_tb is
end entity comparator2_function_tb;

architecture sim of comparator2_function_tb is
    signal a, b        : std_logic_vector(1 downto 0);
    signal eq, gt, lt  : std_logic;
    signal pass_count, fail_count : integer := 0;

    -- Golden-model functions: a `function` returns a value and (by
    -- convention) has no side effects — contrast with the `procedure`
    -- pattern used in earlier modules' `check(...)` helpers, which drove
    -- signals and reported directly rather than returning a value.
    function expected_eq(x, y : integer) return std_logic is
    begin
        if x = y then return '1'; else return '0'; end if;
    end function;

    function expected_gt(x, y : integer) return std_logic is
    begin
        if x > y then return '1'; else return '0'; end if;
    end function;

    function expected_lt(x, y : integer) return std_logic is
    begin
        if x < y then return '1'; else return '0'; end if;
    end function;
begin
    dut: entity work.comparator2
        port map (a => a, b => b, eq => eq, gt => gt, lt => lt);

    stim: process
    begin
        for ai in 0 to 3 loop
            for bi in 0 to 3 loop
                a <= std_logic_vector(to_unsigned(ai, 2));
                b <= std_logic_vector(to_unsigned(bi, 2));
                wait for 2 ns;

                if eq = expected_eq(ai, bi) and gt = expected_gt(ai, bi) and lt = expected_lt(ai, bi) then
                    report "PASS: a=" & integer'image(ai) & " b=" & integer'image(bi);
                    pass_count <= pass_count + 1;
                else
                    report "FAIL: a=" & integer'image(ai) & " b=" & integer'image(bi) severity error;
                    fail_count <= fail_count + 1;
                end if;
            end loop;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/16)" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
