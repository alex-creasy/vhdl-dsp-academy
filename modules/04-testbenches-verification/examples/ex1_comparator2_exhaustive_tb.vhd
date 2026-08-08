library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Exhaustive testbench: with only 2 inputs of 2 bits each, the entire input
-- space is 4 x 4 = 16 combinations - small enough to test EVERY combination,
-- rather than hand-picking a handful of vectors like earlier modules did.
-- Compare this against Module 1's coursework_tb, which only checked 8
-- chosen vectors for a 4-bit adder (a much larger input space: 512 combos).

entity comparator2_exhaustive_tb is
end entity comparator2_exhaustive_tb;

architecture sim of comparator2_exhaustive_tb is
    signal a, b        : std_logic_vector(1 downto 0);
    signal eq, gt, lt  : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.comparator2
        port map (a => a, b => b, eq => eq, gt => gt, lt => lt);

    stim: process
        variable exp_eq, exp_gt, exp_lt : std_logic;
    begin
        for ai in 0 to 3 loop
            for bi in 0 to 3 loop
                a <= std_logic_vector(to_unsigned(ai, 2));
                b <= std_logic_vector(to_unsigned(bi, 2));
                wait for 2 ns;  -- purely combinational DUT, no clock needed - just let it settle

                if ai = bi then exp_eq := '1'; else exp_eq := '0'; end if;
                if ai > bi then exp_gt := '1'; else exp_gt := '0'; end if;
                if ai < bi then exp_lt := '1'; else exp_lt := '0'; end if;

                if eq = exp_eq and gt = exp_gt and lt = exp_lt then
                    report "PASS: a=" & integer'image(ai) & " b=" & integer'image(bi);
                    pass_count <= pass_count + 1;
                else
                    report "FAIL: a=" & integer'image(ai) & " b=" & integer'image(bi) &
                           "  eq=" & std_logic'image(eq) & " gt=" & std_logic'image(gt) & " lt=" & std_logic'image(lt)
                        severity error;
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
