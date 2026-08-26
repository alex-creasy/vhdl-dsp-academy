library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_mult_round_tb is
end entity fixed_mult_round_tb;

architecture sim of fixed_mult_round_tb is
    signal a, b, result : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.fixed_mult_round
        port map (a => a, b => b, result => result);

    stim: process
        procedure check(a_raw, b_raw, expected_raw : integer; msg : string) is
        begin
            a <= std_logic_vector(to_signed(a_raw, 8));
            b <= std_logic_vector(to_signed(b_raw, 8));
            wait for 2 ns;
            if signed(result) = to_signed(expected_raw, 8) then
                report "PASS: " & msg & "  result=" & integer'image(to_integer(signed(result)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected_raw) &
                       " got=" & integer'image(to_integer(signed(result)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- raw values are the Q1.7 two's-complement integers (real value = raw/128)
        check(64, 64, 32, "0.5 x 0.5 = 0.25 exactly, no rounding needed");
        check(64, 65, 33, "exact half-way case: rounds UP from 32.5 to 33");
        check(-64, 64, -32, "-0.5 x 0.5 = -0.25 exactly");
        check(-64, 65, -32, "negative half-way case: rounds to -32, not -33");
        check(100, -30, -23, "generic mixed-sign case");
        check(127, 127, 126, "near-max-positive, deliberately avoiding the a=b=-1.0 corner case");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
