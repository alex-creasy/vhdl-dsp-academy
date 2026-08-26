-- ============================================================
-- BONUS / STRETCH REFERENCE - testbench for fsm_shared_mac_filter_generic
-- See that file's header for the important "not yet run through Vivado"
-- caveat before trusting this.
--
-- Uses the default generics (NUM_TAPS=5, H=[1,2,3,2,1] - Module 11/15's
-- own 5-tap kernel). Expected values below were independently checked
-- with plain Python: sum(h[k]*x[k] for k in range(5)).
--   run 1: x=(1,2,3,4,5)        -> 1*1+2*2+3*3+2*4+1*5   = 1+4+9+8+5   = 27
--   run 2: x=(10,10,10,10,10)   -> (1+2+3+2+1)*10        = 9*10        = 90
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.generic_filter_pkg.all;

entity fsm_shared_mac_filter_generic_tb is
end entity fsm_shared_mac_filter_generic_tb;

architecture sim of fsm_shared_mac_filter_generic_tb is
    signal clk    : std_logic := '0';
    signal reset  : std_logic := '1';
    signal start  : std_logic := '0';
    signal x      : tap_data_array_t(0 to 4) := (others => (others => '0'));
    signal y_out  : std_logic_vector(15 downto 0);
    signal done   : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    -- default generics: NUM_TAPS=5, ACC_WIDTH=16, H=[1,2,3,2,1] (see entity's default)
    dut: entity work.fsm_shared_mac_filter_generic
        port map (clk => clk, reset => reset, start => start, x => x, y_out => y_out, done => done);

    stim: process
        procedure wait_for_done(expected : integer; run_name : string) is
        begin
            for i in 1 to 12 loop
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

        -- run 1: x = (1,2,3,4,5)
        x(0) <= to_signed(1, 8);
        x(1) <= to_signed(2, 8);
        x(2) <= to_signed(3, 8);
        x(3) <= to_signed(4, 8);
        x(4) <= to_signed(5, 8);
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done(27, "run 1 (1,2,3,4,5)");

        wait until rising_edge(clk); wait for 1 ns;  -- let it settle back to idle

        -- run 2: x = (10,10,10,10,10) - reusing the same shared multiplier/accumulator
        x(0) <= to_signed(10, 8);
        x(1) <= to_signed(10, 8);
        x(2) <= to_signed(10, 8);
        x(3) <= to_signed(10, 8);
        x(4) <= to_signed(10, 8);
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done(90, "run 2 (10,10,10,10,10)");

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
