library ieee;
use ieee.std_logic_1164.all;

entity universal_shift_reg4_tb is
end entity universal_shift_reg4_tb;

architecture sim of universal_shift_reg4_tb is
    signal clk         : std_logic := '0';
    signal reset       : std_logic := '1';
    signal mode        : std_logic_vector(1 downto 0) := "00";
    signal serial_in   : std_logic := '0';
    signal parallel_in : std_logic_vector(3 downto 0) := "0000";
    signal q           : std_logic_vector(3 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;  -- 10 ns period

    dut: entity work.universal_shift_reg4
        port map (clk => clk, reset => reset, mode => mode, serial_in => serial_in,
                   parallel_in => parallel_in, q => q);

    stim: process
        procedure check(expected : std_logic_vector(3 downto 0); msg : string) is
        begin
            if q = expected then
                report "PASS: " & msg & "  q=" & to_string(q);
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & to_string(expected) & " got=" & to_string(q)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- reset
        reset <= '1'; mode <= "00";
        wait until rising_edge(clk); wait for 1 ns;
        check("0000", "after reset");
        reset <= '0';

        -- parallel load "1010"
        mode <= "11"; parallel_in <= "1010";
        wait until rising_edge(clk); wait for 1 ns;
        check("1010", "parallel load 1010");

        -- shift right, serial_in='1' -> expect 1101
        mode <= "01"; serial_in <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check("1101", "shift right, serial_in=1");

        -- shift right again, serial_in='0' -> expect 0110
        mode <= "01"; serial_in <= '0';
        wait until rising_edge(clk); wait for 1 ns;
        check("0110", "shift right, serial_in=0");

        -- shift left, serial_in='1' -> expect 1101
        mode <= "10"; serial_in <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check("1101", "shift left, serial_in=1");

        -- hold — value must not change even though serial_in/parallel_in change
        mode <= "00"; serial_in <= '1'; parallel_in <= "1111";
        wait until rising_edge(clk); wait for 1 ns;
        check("1101", "hold — should be unchanged");

        -- another hold cycle for good measure
        wait until rising_edge(clk); wait for 1 ns;
        check("1101", "hold — still unchanged on second cycle");

        -- reset again
        reset <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check("0000", "reset again mid-sequence");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
