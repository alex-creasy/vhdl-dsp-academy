library ieee;
use ieee.std_logic_1164.all;

-- Drives a full press-release-press cycle through a bouncy button (each
-- press/release bounces several times before settling — the exact same
-- style of sequence Example 2's testbench used) and checks led_out toggles
-- exactly on the two clean rising edges, ignoring every bounce and the one
-- falling edge in between. Verified by a cycle-accurate Python model:
-- led_out=1 partway through (cycle 20, after the first clean rising edge),
-- and back to led_out=0 by the end (cycle 54, after the second).

entity button_toggle_coursework_tb is
end entity button_toggle_coursework_tb;

architecture sim of button_toggle_coursework_tb is
    signal clk          : std_logic := '0';
    signal reset        : std_logic := '1';
    signal noisy_button : std_logic := '0';
    signal led_out      : std_logic;

    type bit_array is array (natural range <>) of std_logic;
    -- press (bounce up), hold high, release (bounce down), hold low, press again (bounce up)
    constant seq : bit_array(0 to 53) := (
        '0','1','0','1','1','0','1','1','1','1','1','1',
        '1','1','1','1','1','1',
        '1','0','1','0','0','1','0','0','0','0','0','0',
        '0','0','0','0','0','0',
        '0','1','0','1','1','0','1','1','1','1','1','1',
        '1','1','1','1','1','1'
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.button_toggle_coursework
        port map (clk => clk, reset => reset, noisy_button => noisy_button, led_out => led_out);

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 53 loop
            noisy_button <= seq(i);
            wait until rising_edge(clk); wait for 1 ns;

            if i = 20 then
                if led_out = '1' then
                    report "PASS: led_out=1 at cycle 20, after the first clean rising edge";
                    pass_count := pass_count + 1;
                else
                    report "FAIL: expected led_out=1 at cycle 20, got " & std_logic'image(led_out) severity error;
                    fail_count := fail_count + 1;
                end if;
            end if;
        end loop;

        if led_out = '0' then
            report "PASS: led_out=0 after 54 cycles, back off after the second clean rising edge";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected led_out=0 at end, got " & std_logic'image(led_out) severity error;
            fail_count := fail_count + 1;
        end if;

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
