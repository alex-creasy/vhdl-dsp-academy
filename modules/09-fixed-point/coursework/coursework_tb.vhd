library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_add_saturate_tb is
end entity fixed_add_saturate_tb;

architecture sim of fixed_add_saturate_tb is
    signal a, b, sum : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.fixed_add_saturate
        port map (a => a, b => b, sum => sum);

    stim: process
        procedure check(a_raw, b_raw, expected_raw : integer; msg : string) is
        begin
            a <= std_logic_vector(to_signed(a_raw, 8));
            b <= std_logic_vector(to_signed(b_raw, 8));
            wait for 2 ns;
            if signed(sum) = to_signed(expected_raw, 8) then
                report "PASS: " & msg & "  sum=" & integer'image(to_integer(signed(sum)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected_raw) &
                       " got=" & integer'image(to_integer(signed(sum)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        check(0, 0, 0, "zero + zero");
        check(10, 20, 30, "simple in-range add, no saturation");
        check(100, 27, 127, "exactly at max (127) - boundary, must NOT saturate incorrectly");
        check(100, 28, 127, "one past max - must saturate to 127");
        check(-100, -28, -128, "exactly at min (-128) - boundary, must NOT saturate incorrectly");
        check(-100, -29, -128, "one past min - must saturate to -128");
        check(127, 127, 127, "max + max - heavy positive overflow, saturate to 127");
        check(-128, -128, -128, "min + min - heavy negative overflow, saturate to -128");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
