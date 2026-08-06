-- ============================================================
-- Self-checking testbench for ripple_adder4
-- Do not edit. Run this against your coursework_skeleton.vhd
-- (with the TODOs filled in) via Vivado's simulator.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity ripple_adder4_tb is
end entity ripple_adder4_tb;

architecture sim of ripple_adder4_tb is
    signal a, b, sum : std_logic_vector(3 downto 0);
    signal cin, cout : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.ripple_adder4
        port map (a => a, b => b, cin => cin, sum => sum, cout => cout);

    stim: process
        procedure check(av, bv, cinv : integer; label_str : string) is
            variable expected : integer;
            variable exp_sum  : integer;
            variable exp_cout : std_logic;
        begin
            a   <= std_logic_vector(to_unsigned(av, 4));
            b   <= std_logic_vector(to_unsigned(bv, 4));
            cin <= '1' when cinv = 1 else '0';
            wait for 10 ns;

            expected := av + bv + cinv;
            exp_sum  := expected mod 16;
            exp_cout := '1' when expected >= 16 else '0';

            if to_integer(unsigned(sum)) = exp_sum and cout = exp_cout then
                report "PASS: " & label_str &
                       "  a=" & integer'image(av) & " b=" & integer'image(bv) & " cin=" & integer'image(cinv) &
                       "  -> sum=" & integer'image(to_integer(unsigned(sum))) & " cout=" & std_logic'image(cout);
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & label_str &
                       "  a=" & integer'image(av) & " b=" & integer'image(bv) & " cin=" & integer'image(cinv) &
                       "  expected sum=" & integer'image(exp_sum) & " cout=" & std_logic'image(exp_cout) &
                       "  got sum=" & integer'image(to_integer(unsigned(sum))) & " cout=" & std_logic'image(cout)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        check(0, 0, 0, "zero + zero");
        check(1, 1, 0, "simple add, no carry");
        check(15, 15, 0, "max + max, no cin");
        check(15, 15, 1, "max + max + cin, full overflow");
        check(15, 0, 1, "carry propagation through all 4 bits");
        check(8, 8, 0, "mid-range, carry into top bit only");
        check(5, 10, 0, "arbitrary combination A");
        check(9, 6, 1, "arbitrary combination B with cin");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
