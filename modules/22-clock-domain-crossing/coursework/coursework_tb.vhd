library ieee;
use ieee.std_logic_1164.all;

entity req_ack_handshake_tb is
end entity req_ack_handshake_tb;

architecture sim of req_ack_handshake_tb is
    signal clk_src      : std_logic := '0';
    signal clk_dst      : std_logic := '0';
    signal req_in       : std_logic := '0';
    signal req_seen_dst : std_logic;
    signal ack_out      : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk_src <= not clk_src after 5 ns;  -- 10 ns period
    clk_dst <= not clk_dst after 3 ns;  -- 6 ns period

    dut: entity work.req_ack_handshake
        port map (clk_src => clk_src, clk_dst => clk_dst, req_in => req_in,
                   req_seen_dst => req_seen_dst, ack_out => ack_out);

    stim: process
        procedure check(sig : std_logic; expected : std_logic; msg : string) is
        begin
            if sig = expected then
                report "PASS: " & msg;
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & std_logic'image(expected) & " got=" & std_logic'image(sig)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- assert the request and hold it
        req_in <= '1';
        wait for 60 ns;  -- generous window: request should have reached the destination domain by now
        check(req_seen_dst, '1', "req_seen_dst went high after request asserted");

        wait for 60 ns;  -- generous further window: the acknowledge should have made the full round trip back
        check(ack_out, '1', "ack_out went high - full round trip completed");

        -- deassert and confirm everything unwinds correctly
        req_in <= '0';
        wait for 60 ns;
        check(req_seen_dst, '0', "req_seen_dst returned low after request deasserted");

        wait for 60 ns;
        check(ack_out, '0', "ack_out returned low - full round trip unwound");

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
