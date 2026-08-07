library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Verifies both correctness (the final accumulated total) AND the
-- pipeline's latency: notice the checks below confirm acc is STILL 0
-- immediately after the first real input is presented, and only reflects
-- that input's contribution 2 clock edges later — the concrete,
-- measurable version of this module's "pipelining adds latency" claim.

entity mac_unit_pipelined_tb is
end entity mac_unit_pipelined_tb;

architecture sim of mac_unit_pipelined_tb is
    signal clk    : std_logic := '0';
    signal clear  : std_logic := '1';
    signal enable : std_logic := '0';
    signal a, b   : std_logic_vector(7 downto 0) := (others => '0');
    signal acc    : std_logic_vector(23 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.mac_unit_pipelined
        generic map (DATA_WIDTH => 8, ACC_WIDTH => 24)
        port map (clk => clk, clear => clear, enable => enable, a => a, b => b, acc => acc);

    stim: process
        procedure check(expected : integer; msg : string) is
        begin
            if to_integer(signed(acc)) = expected then
                report "PASS: " & msg & "  acc=" & integer'image(to_integer(signed(acc)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected) &
                       " got=" & integer'image(to_integer(signed(acc)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- edge 1: clear pulse
        clear <= '1'; enable <= '0'; a <= std_logic_vector(to_signed(0, 8)); b <= std_logic_vector(to_signed(0, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "after clear");
        clear <= '0';

        -- edge 2: first real input presented (2*3=6) — but it hasn't reached the accumulator yet
        enable <= '1'; a <= std_logic_vector(to_signed(2, 8)); b <= std_logic_vector(to_signed(3, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "one cycle after first input — still 0, pipeline hasn't delivered it yet");

        -- edge 3: second input presented (4*5=20) — meanwhile the FIRST product (6) lands now
        enable <= '1'; a <= std_logic_vector(to_signed(4, 8)); b <= std_logic_vector(to_signed(5, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(6, "first product (6) has now arrived — 2 cycles after it was presented");

        -- edge 4: garbage input with enable=0 — must be ignored; meanwhile second product (20) lands
        enable <= '0'; a <= std_logic_vector(to_signed(99, 8)); b <= std_logic_vector(to_signed(99, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(26, "second product (20) arrived: 6+20=26");

        -- edge 5: third input presented (1*1=1) — meanwhile the garbage cycle's (disabled) contribution correctly does nothing
        enable <= '1'; a <= std_logic_vector(to_signed(1, 8)); b <= std_logic_vector(to_signed(1, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(26, "disabled cycle's garbage correctly ignored — still 26");

        -- edge 6: idle — the third product (1) finally lands
        enable <= '0'; a <= std_logic_vector(to_signed(0, 8)); b <= std_logic_vector(to_signed(0, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(27, "third product (1) arrived: 26+1=27 — final total");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
