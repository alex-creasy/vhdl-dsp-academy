library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Two computations in sequence, verifying the shared multiplier and
-- accumulator correctly reset and reuse between runs:
--   run 1: x=(10,20,30) -> 1*10 + 2*20 + 1*30 = 10+40+30 = 80
--   run 2: x=(5,5,5)    -> 1*5  + 2*5  + 1*5  = 5+10+5   = 20

entity fsm_shared_mac_filter_tb is
end entity fsm_shared_mac_filter_tb;

architecture sim of fsm_shared_mac_filter_tb is
    signal clk    : std_logic := '0';
    signal reset  : std_logic := '1';
    signal start  : std_logic := '0';
    signal x0, x1, x2 : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out  : std_logic_vector(15 downto 0);
    signal done   : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.fsm_shared_mac_filter
        generic map (DATA_WIDTH => 8, COEFF_WIDTH => 3, ACC_WIDTH => 16)
        port map (clk => clk, reset => reset, start => start, x0 => x0, x1 => x1, x2 => x2,
                   y_out => y_out, done => done);

    stim: process
        procedure wait_for_done(expected : integer; run_name : string) is
        begin
            -- poll once per rising edge until done pulses (robust to exact FSM timing)
            for i in 1 to 10 loop
                wait until rising_edge(clk); wait for 1 ns;
                if done = '1' then
                    if to_integer(signed(y_out)) = expected then
                        report "PASS: " & run_name & "  y_out=" & integer'image(to_integer(signed(y_out)));
                        pass_count <= pass_count + 1;
                    else
                        report "FAIL: " & run_name & "  expected=" & integer'image(expected) &
                               " got=" & integer'image(to_integer(signed(y_out)))
                            severity error;
                        fail_count <= fail_count + 1;
                    end if;
                    exit;
                end if;
            end loop;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';

        -- run 1
        x0 <= std_logic_vector(to_signed(10, 8));
        x1 <= std_logic_vector(to_signed(20, 8));
        x2 <= std_logic_vector(to_signed(30, 8));
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done(80, "run 1 (10,20,30)");

        wait until rising_edge(clk); wait for 1 ns;  -- let it settle back to idle

        -- run 2 — reusing the same shared multiplier and accumulator
        x0 <= std_logic_vector(to_signed(5, 8));
        x1 <= std_logic_vector(to_signed(5, 8));
        x2 <= std_logic_vector(to_signed(5, 8));
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done(20, "run 2 (5,5,5)");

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
