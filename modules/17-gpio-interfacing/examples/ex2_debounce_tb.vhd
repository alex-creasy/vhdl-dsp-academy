library ieee;
use ieee.std_logic_1164.all;

-- Feeds a hand/Python-verified "bouncy button press" sequence — several
-- 0/1 toggles before settling high — and checks clean_out against the
-- exact expected trace: it must stay 0 until the input has been stable at
-- 1 for DEBOUNCE_CYCLES=4 consecutive cycles (that happens at cycle 10),
-- and must never chatter afterward.

entity debounce_tb is
end entity debounce_tb;

architecture sim of debounce_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal noisy_in  : std_logic := '0';
    signal clean_out : std_logic;
    signal pass_count, fail_count : integer := 0;

    type bit_array is array (natural range <>) of std_logic;
    constant noisy    : bit_array(0 to 15) := ('0','1','0','1','1','0','1','1','1','1','1','1','1','1','1','1');
    constant expected : bit_array(0 to 15) := ('0','0','0','0','0','0','0','0','0','0','1','1','1','1','1','1');
begin
    clk <= not clk after 5 ns;

    dut: entity work.debounce_filter
        generic map (DEBOUNCE_CYCLES => 4)
        port map (clk => clk, reset => reset, noisy_in => noisy_in, clean_out => clean_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 15 loop
            noisy_in <= noisy(i);
            wait until rising_edge(clk); wait for 1 ns;
            if clean_out = expected(i) then
                report "PASS: cycle " & integer'image(i) & " clean_out=" & std_logic'image(clean_out);
                pass_count <= pass_count + 1;
            else
                report "FAIL: cycle " & integer'image(i) & " expected=" & std_logic'image(expected(i)) &
                       " got=" & std_logic'image(clean_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing"
                severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
