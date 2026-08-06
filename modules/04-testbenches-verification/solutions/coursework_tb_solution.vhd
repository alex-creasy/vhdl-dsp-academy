-- ============================================================
-- REFERENCE SOLUTION — exhaustive, golden-model testbench for
-- priority_encoder4. Try writing your own first (coursework_tb_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity priority_encoder4_tb is
end entity priority_encoder4_tb;

architecture sim of priority_encoder4_tb is
    signal d     : std_logic_vector(3 downto 0) := (others => '0');
    signal code  : std_logic_vector(1 downto 0);
    signal valid : std_logic;
    signal pass_count, fail_count : integer := 0;

    subtype result3_t is std_logic_vector(2 downto 0);

    function golden_model(d_val : std_logic_vector(3 downto 0)) return result3_t is
    begin
        if    d_val(3) = '1' then return "111";
        elsif d_val(2) = '1' then return "101";
        elsif d_val(1) = '1' then return "011";
        elsif d_val(0) = '1' then return "001";
        else                      return "000";
        end if;
    end function;

begin
    dut: entity work.priority_encoder4
        port map (d => d, code => code, valid => valid);

    stim: process
        variable expected : result3_t;
    begin
        for i in 0 to 15 loop
            d <= std_logic_vector(to_unsigned(i, 4));
            wait for 2 ns;

            expected := golden_model(std_logic_vector(to_unsigned(i, 4)));

            if (code & valid) = expected then
                report "PASS: d=" & integer'image(i) & " -> code/valid correct";
                pass_count <= pass_count + 1;
            else
                report "FAIL: d=" & integer'image(i) &
                       "  expected=" & to_string(expected) &
                       "  got=" & to_string(code & valid)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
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
