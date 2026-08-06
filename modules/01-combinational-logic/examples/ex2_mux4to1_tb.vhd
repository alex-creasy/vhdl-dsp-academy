library ieee;
use ieee.std_logic_1164.all;

entity mux4to1_tb is
end entity mux4to1_tb;

architecture sim of mux4to1_tb is
    signal sel : std_logic_vector(1 downto 0);
    signal d0, d1, d2, d3, y : std_logic;
begin
    dut: entity work.mux4to1
        port map (sel => sel, d0 => d0, d1 => d1, d2 => d2, d3 => d3, y => y);

    stim: process
        procedure check(expected : std_logic; msg : string) is
        begin
            assert y = expected
                report "FAIL: " & msg & " -- expected " & std_logic'image(expected) & " got " & std_logic'image(y)
                severity failure;
            report "PASS: " & msg;
        end procedure;
    begin
        d0 <= '1'; d1 <= '0'; d2 <= '0'; d3 <= '0';
        sel <= "00"; wait for 10 ns; check('1', "sel=00 selects d0");

        d0 <= '0'; d1 <= '1'; d2 <= '0'; d3 <= '0';
        sel <= "01"; wait for 10 ns; check('1', "sel=01 selects d1");

        d0 <= '0'; d1 <= '0'; d2 <= '1'; d3 <= '0';
        sel <= "10"; wait for 10 ns; check('1', "sel=10 selects d2");

        d0 <= '0'; d1 <= '0'; d2 <= '0'; d3 <= '1';
        sel <= "11"; wait for 10 ns; check('1', "sel=11 selects d3");

        report "ALL TESTS PASSED" severity note;
        wait;
    end process;
end architecture sim;
