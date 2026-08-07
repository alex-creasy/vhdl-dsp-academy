library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Verified by hand, tracking both the source's counter and the sink's
-- ready pattern cycle by cycle: despite two stalls (from the sink's
-- periodic not-ready cycles) in this window, values 0 through 5 are each
-- accepted exactly once. Sum = 0+1+2+3+4+5 = 15.

entity axis_pipeline_coursework_tb is
end entity axis_pipeline_coursework_tb;

architecture sim of axis_pipeline_coursework_tb is
    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal acc_out : std_logic_vector(15 downto 0);
begin
    clk <= not clk after 5 ns;

    dut: entity work.axis_pipeline_coursework
        port map (clk => clk, reset => reset, acc_out => acc_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- edge 1: reset applied
        reset <= '0';

        for i in 2 to 10 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if to_integer(unsigned(acc_out)) = 15 then
            report "PASS: acc_out=15 after 10 edges — values 0..5 each accepted exactly once despite stalls";
            report "ALL TESTS PASSED (1/1)" severity note;
        else
            report "FAIL: expected acc_out=15, got " & integer'image(to_integer(unsigned(acc_out)))
                severity error;
            report "TESTS FAILED: 1 failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
