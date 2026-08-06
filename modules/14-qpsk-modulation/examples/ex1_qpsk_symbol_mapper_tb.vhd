library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Only 4 possible inputs — exhaustive testing (Module 4's technique)
-- rather than picking a subset.

entity qpsk_symbol_mapper_tb is
end entity qpsk_symbol_mapper_tb;

architecture sim of qpsk_symbol_mapper_tb is
    signal bits_in : std_logic_vector(1 downto 0);
    signal i_out, q_out : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    dut: entity work.qpsk_symbol_mapper
        port map (bits_in => bits_in, i_out => i_out, q_out => q_out);

    stim: process
        procedure check(bits : std_logic_vector(1 downto 0); exp_i, exp_q : integer) is
        begin
            bits_in <= bits;
            wait for 2 ns;
            if to_integer(signed(i_out)) = exp_i and to_integer(signed(q_out)) = exp_q then
                report "PASS: bits=" & to_string(bits) & " -> I=" & integer'image(exp_i) & " Q=" & integer'image(exp_q);
                pass_count <= pass_count + 1;
            else
                report "FAIL: bits=" & to_string(bits) & " expected I=" & integer'image(exp_i) & " Q=" & integer'image(exp_q) &
                       " got I=" & integer'image(to_integer(signed(i_out))) & " Q=" & integer'image(to_integer(signed(q_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        check("00", 100, 100);
        check("01", -100, 100);
        check("11", -100, -100);
        check("10", 100, -100);

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/4)" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
