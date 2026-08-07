library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity counter4bit_tb is
end entity counter4bit_tb;

architecture sim of counter4bit_tb is
    signal clk    : std_logic := '0';
    signal reset  : std_logic := '1';
    signal enable : std_logic := '0';
    signal count  : std_logic_vector(3 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;  -- 10 ns period

    dut: entity work.counter4bit
        port map (clk => clk, reset => reset, enable => enable, count => count);

    stim: process
        procedure check(expected : integer; msg : string) is
        begin
            if to_integer(unsigned(count)) = expected then
                report "PASS: " & msg & "  count=" & integer'image(to_integer(unsigned(count)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected) &
                       " got=" & integer'image(to_integer(unsigned(count)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- reset, disabled
        reset <= '1'; enable <= '0';
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "after reset, count should be 0");
        reset <= '0';

        -- still disabled: count must hold at 0
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "enable=0, count should hold");

        -- enable and count 16 steps, expecting wraparound 15 -> 0
        enable <= '1';
        for i in 1 to 16 loop
            wait until rising_edge(clk); wait for 1 ns;
            check(i mod 16, "counting up, step " & integer'image(i));
        end loop;

        -- disable again mid-count, confirm it holds at 0 (just wrapped)
        enable <= '0';
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "enable=0 after wraparound, should hold at 0");

        -- one more enabled step to confirm it resumes correctly
        enable <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check(1, "resumed counting after hold");

        -- reset mid-count
        reset <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "reset asserted mid-count, should return to 0");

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
