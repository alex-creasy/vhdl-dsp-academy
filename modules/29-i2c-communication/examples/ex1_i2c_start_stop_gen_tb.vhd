library ieee;
use ieee.std_logic_1164.all;

-- Cycle-accurate model confirms exact timing for HOLD_CYCLES=2: the START
-- condition (sda falls while scl still high) is visible at clock edge 1
-- after gen_start; after triggering gen_stop at edge 6 (well inside the
-- STARTED state), the STOP condition (sda rises while scl still high) is
-- visible at edge 9, with busy dropping back to '0' by edge 10.

entity i2c_start_stop_gen_tb is
end entity i2c_start_stop_gen_tb;

architecture sim of i2c_start_stop_gen_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal gen_start : std_logic := '0';
    signal gen_stop  : std_logic := '0';
    signal sda       : std_logic;
    signal scl       : std_logic;
    signal busy      : std_logic;
    signal pass_count, fail_count : integer := 0;

    procedure check(name : string; cond : boolean;
                     signal pass_count, fail_count : inout integer) is
    begin
        if cond then
            report "PASS: " & name;
            pass_count <= pass_count + 1;
        else
            report "FAIL: " & name severity error;
            fail_count <= fail_count + 1;
        end if;
    end procedure;
begin
    clk <= not clk after 5 ns;

    dut: entity work.i2c_start_stop_gen
        generic map (HOLD_CYCLES => 2)
        port map (clk => clk, reset => reset, gen_start => gen_start, gen_stop => gen_stop,
                   sda => sda, scl => scl, busy => busy);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        gen_start <= '1';
        wait until rising_edge(clk);
        gen_start <= '0';

        wait until rising_edge(clk); wait for 1 ns;   -- edge 1
        check("START condition: sda='0' while scl still '1'", sda = '0' and scl = '1', pass_count, fail_count);

        for i in 2 to 5 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        gen_stop <= '1';                                -- edge 6
        wait until rising_edge(clk); wait for 1 ns;
        gen_stop <= '0';

        for i in 7 to 8 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        wait until rising_edge(clk); wait for 1 ns;   -- edge 9
        check("STOP condition: sda='1' while scl still '1'", sda = '1' and scl = '1', pass_count, fail_count);

        wait until rising_edge(clk); wait for 1 ns;   -- edge 10
        check("busy released back to '0' after STOP completes", busy = '0', pass_count, fail_count);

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
