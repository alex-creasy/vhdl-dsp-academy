library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity shared_multiplier_tb is
end entity shared_multiplier_tb;

architecture sim of shared_multiplier_tb is
    signal sel     : std_logic;
    signal a0, a1  : std_logic_vector(7 downto 0);
    signal b0, b1  : std_logic_vector(7 downto 0);
    signal product : std_logic_vector(15 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.shared_multiplier
        port map (sel => sel, a0 => a0, a1 => a1, b0 => b0, b1 => b1, product => product);

    stim: process
    begin
        a0 <= std_logic_vector(to_signed(10, 8));
        a1 <= std_logic_vector(to_signed(20, 8));
        b0 <= std_logic_vector(to_signed(3, 8));
        b1 <= std_logic_vector(to_signed(5, 8));

        sel <= '0';
        wait for 2 ns;
        if to_integer(signed(product)) = 30 then
            report "PASS: sel=0 -> 10*3=30";
            pass_count <= pass_count + 1;
        else
            report "FAIL: sel=0 expected 30, got " & integer'image(to_integer(signed(product))) severity error;
            fail_count <= fail_count + 1;
        end if;

        sel <= '1';
        wait for 2 ns;
        if to_integer(signed(product)) = 100 then
            report "PASS: sel=1 -> 20*5=100";
            pass_count <= pass_count + 1;
        else
            report "FAIL: sel=1 expected 100, got " & integer'image(to_integer(signed(product))) severity error;
            fail_count <= fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/2)" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
