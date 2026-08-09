library ieee;
use ieee.std_logic_1164.all;

-- Two independent checks: (1) with every pin configured as an output,
-- confirm the physical pin follows data_out immediately (it's a plain
-- concurrent tri-state assignment, no clock involved); (2) with every pin
-- configured as an input, drive the pin externally (safe now - the DUT is
-- releasing every bit to 'Z') and confirm data_in_sync reflects it exactly
-- 2 clock edges later, the double-flop synchronizer's known latency.

entity gpio_port_tb is
end entity gpio_port_tb;

architecture sim of gpio_port_tb is
    signal clk          : std_logic := '0';
    signal reset        : std_logic := '1';
    signal dir          : std_logic_vector(3 downto 0) := (others => '0');
    signal data_out     : std_logic_vector(3 downto 0) := (others => '0');
    signal data_in_sync : std_logic_vector(3 downto 0);
    -- 'Z', not left to default. This testbench assigns `pin` later, and
    -- in VHDL a process that assigns a signal ANYWHERE drives it
    -- EVERYWHERE -- for the whole simulation, from time zero. An
    -- uninitialised driver starts at 'U', and 'U' dominates std_logic
    -- resolution, so during phase 1 the DUT would be driving '1' and '0'
    -- onto a pin this testbench was simultaneously holding at 'U'.
    --
    -- The result reads as a broken DUT. It is a broken testbench.
    signal pin          : std_logic_vector(3 downto 0) := (others => 'Z');
    signal pass_count, fail_count : integer := 0;

    procedure check(name : string; got, expected : std_logic_vector;
                     signal pass_count, fail_count : inout integer) is
    begin
        if got = expected then
            report "PASS: " & name;
            pass_count <= pass_count + 1;
        else
            report "FAIL: " & name severity error;
            fail_count <= fail_count + 1;
        end if;
    end procedure;
begin
    clk <= not clk after 5 ns;

    dut: entity work.gpio_port
        generic map (WIDTH => 4)
        port map (clk => clk, reset => reset, dir => dir, data_out => data_out,
                   data_in_sync => data_in_sync, pin => pin);

    stim: process
    begin
        -- Release the bus explicitly as well as by initialisation. The
        -- declaration above sets the driver's starting value; this makes
        -- the intent visible at the point it matters, and survives
        -- someone later adding an assignment earlier in the process.
        pin <= (others => 'Z');

        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        -- Phase 1: every pin an output
        dir <= "1111";
        data_out <= "1010";
        wait for 1 ns;
        check("output mode: pin follows data_out=1010", pin, std_logic_vector'("1010"), pass_count, fail_count);

        data_out <= "0101";
        wait for 1 ns;
        check("output mode: pin follows data_out=0101", pin, std_logic_vector'("0101"), pass_count, fail_count);

        -- Phase 2: every pin an input - DUT releases every bit to 'Z',
        -- so the testbench can safely drive `pin` itself. Note that this
        -- is only safe because the DUT has released: two drivers both
        -- forcing a level would resolve to 'X'.
        dir <= "0000";
        wait until rising_edge(clk); wait for 1 ns;   -- let outputs release

        pin <= "1100";
        wait until rising_edge(clk); wait for 1 ns;   -- stage 1 samples
        wait until rising_edge(clk); wait for 1 ns;   -- stage 2 samples - now visible
        check("input mode: data_in_sync follows pin=1100 after 2 edges", data_in_sync, std_logic_vector'("1100"), pass_count, fail_count);

        pin <= "0011";
        wait until rising_edge(clk); wait for 1 ns;
        wait until rising_edge(clk); wait for 1 ns;
        check("input mode: data_in_sync follows pin=0011 after 2 edges", data_in_sync, std_logic_vector'("0011"), pass_count, fail_count);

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
