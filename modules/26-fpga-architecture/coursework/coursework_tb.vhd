library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for the LUT-built full adder. Don't edit.
--
-- All eight input combinations, checked against a+b+cin as arithmetic.
-- If your INIT values are right the two truth tables ARE addition, which
-- is the point of the exercise.

entity full_adder_lut_tb is
end entity full_adder_lut_tb;

architecture sim of full_adder_lut_tb is
    signal a, b, cin : std_logic := '0';
    signal sum, cout : std_logic;

    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.full_adder_lut
        port map (a => a, b => b, cin => cin, sum => sum, cout => cout);

    stim: process
        variable ok       : boolean := true;
        variable total    : integer;
        variable got_sum  : integer;
        variable got_cout : integer;
    begin
        for idx in 0 to 7 loop
            if (idx mod 2) = 1 then a <= '1'; else a <= '0'; end if;
            if ((idx / 2) mod 2) = 1 then b <= '1'; else b <= '0'; end if;
            if ((idx / 4) mod 2) = 1 then cin <= '1'; else cin <= '0'; end if;
            wait for 10 ns;

            total := (idx mod 2) + ((idx / 2) mod 2) + ((idx / 4) mod 2);
            if sum = '1' then got_sum := 1; else got_sum := 0; end if;
            if cout = '1' then got_cout := 1; else got_cout := 0; end if;

            if got_sum /= (total mod 2) or got_cout /= (total / 2) then
                report "FAIL: a=" & integer'image(idx mod 2) &
                       " b=" & integer'image((idx / 2) mod 2) &
                       " cin=" & integer'image((idx / 4) mod 2) &
                       " expected sum=" & integer'image(total mod 2) &
                       " cout=" & integer'image(total / 2) &
                       " got sum=" & integer'image(got_sum) &
                       " cout=" & integer'image(got_cout) severity error;
                ok := false;
            end if;
        end loop;

        if ok then
            report "PASS: two look-up tables add three bits correctly";
            pass_count <= pass_count + 1;
        else
            fail_count <= fail_count + 1;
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
