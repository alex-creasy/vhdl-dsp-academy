library ieee;
use ieee.std_logic_1164.all;

-- Changes async_in at an arbitrary time NOT aligned to clk_dst's edges
-- (representing it genuinely coming from an unrelated clock domain), then
-- waits a generous number of clk_dst cycles before checking - robust
-- "eventually settles correctly" verification, deliberately not pinned to
-- an exact cycle count, since exact cross-domain timing isn't the point
-- here (see the design file's comments on what simulation can and can't
-- verify about this circuit).

entity sync_2ff_tb is
end entity sync_2ff_tb;

architecture sim of sync_2ff_tb is
    signal clk_dst  : std_logic := '0';
    signal async_in : std_logic := '0';
    signal sync_out : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk_dst <= not clk_dst after 5 ns;  -- 10 ns period

    dut: entity work.sync_2ff
        port map (clk_dst => clk_dst, async_in => async_in, sync_out => sync_out);

    stim: process
        procedure check(expected : std_logic; msg : string) is
        begin
            if sync_out = expected then
                report "PASS: " & msg & "  sync_out=" & std_logic'image(sync_out);
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & std_logic'image(expected) &
                       " got=" & std_logic'image(sync_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        wait for 23 ns;  -- deliberately NOT aligned to clk_dst's 5/15/25/... edges
        async_in <= '1';
        wait for 50 ns;  -- generous window: 5 full clk_dst periods
        check('1', "async_in=1, settled after a generous window");

        wait for 17 ns;  -- again, deliberately unaligned
        async_in <= '0';
        wait for 50 ns;
        check('0', "async_in=0, settled after a generous window");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- every process has finished and the simulator still has work
        -- scheduled. The testbench passes and then hangs.
        std.env.stop;
        wait;
    end process;
end architecture sim;
