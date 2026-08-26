library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Two genuinely independent clocks with unrelated periods (10 ns and 6 ns
-- - not simple multiples of each other), which is what makes this a
-- meaningful cross-domain test rather than same-clock logic. Rather than
-- pin down an exact expected cycle (fragile and not really the point of
-- CDC verification), this counts how many pulse_out events occur over a
-- generous window and checks it's exactly 1 - the property that actually
-- matters: the single source event produces exactly one destination
-- event, neither lost nor duplicated.

entity pulse_sync_tb is
end entity pulse_sync_tb;

architecture sim of pulse_sync_tb is
    signal clk_src   : std_logic := '0';
    signal clk_dst   : std_logic := '0';
    signal pulse_in  : std_logic := '0';
    signal pulse_out : std_logic;
    signal pulse_count : integer := 0;
begin
    clk_src <= not clk_src after 5 ns;  -- 10 ns period
    clk_dst <= not clk_dst after 3 ns;  -- 6 ns period - deliberately unrelated to clk_src

    dut: entity work.pulse_sync
        port map (clk_src => clk_src, pulse_in => pulse_in, clk_dst => clk_dst, pulse_out => pulse_out);

    -- monitor: count every destination-domain pulse over the whole run
    monitor: process (clk_dst)
    begin
        if rising_edge(clk_dst) then
            if pulse_out = '1' then
                pulse_count <= pulse_count + 1;
            end if;
        end if;
    end process monitor;

    stim: process
    begin
        wait until rising_edge(clk_src); wait for 1 ns;
        pulse_in <= '1';
        wait until rising_edge(clk_src); wait for 1 ns;
        pulse_in <= '0';  -- exactly one source-domain pulse, one clk_src cycle wide

        wait for 200 ns;  -- generous window: over 30 clk_dst cycles

        if pulse_count = 1 then
            report "PASS: exactly 1 destination pulse observed for 1 source pulse (count=" &
                   integer'image(pulse_count) & ")";
            report "ALL TESTS PASSED (1/1)" severity note;
        else
            report "FAIL: expected exactly 1 destination pulse, observed " & integer'image(pulse_count)
                severity error;
            report "TESTS FAILED: 1 failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- every process has finished and the simulator still has work
        -- scheduled. The testbench passes and then hangs.
        std.env.stop;
        wait;
    end process;
end architecture sim;
