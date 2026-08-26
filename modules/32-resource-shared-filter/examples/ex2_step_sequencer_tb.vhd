library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity step_sequencer_tb is
end entity step_sequencer_tb;

architecture sim of step_sequencer_tb is
    signal clk        : std_logic := '0';
    signal reset      : std_logic := '1';
    signal start      : std_logic := '0';
    signal step_idx   : std_logic_vector(1 downto 0);
    signal step_valid : std_logic;
    signal done       : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.step_sequencer
        port map (clk => clk, reset => reset, start => start, step_idx => step_idx,
                   step_valid => step_valid, done => done);

    stim: process
        procedure check(exp_idx : std_logic_vector(1 downto 0); exp_valid, exp_done : std_logic; msg : string) is
        begin
            if step_idx = exp_idx and step_valid = exp_valid and done = exp_done then
                report "PASS: " & msg;
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected idx=" & to_string(exp_idx) & " valid=" & std_logic'image(exp_valid) &
                       " done=" & std_logic'image(exp_done) &
                       "  got idx=" & to_string(step_idx) & " valid=" & std_logic'image(step_valid) & " done=" & std_logic'image(done)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';
        start <= '1';

        wait until rising_edge(clk); wait for 1 ns;
        check("00", '1', '0', "step 0");
        start <= '0';

        wait until rising_edge(clk); wait for 1 ns;
        check("01", '1', '0', "step 1");

        wait until rising_edge(clk); wait for 1 ns;
        check("10", '1', '0', "step 2");

        wait until rising_edge(clk); wait for 1 ns;
        check("00", '0', '1', "done");

        wait until rising_edge(clk); wait for 1 ns;
        check("00", '0', '0', "back to idle");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
