-- ============================================================
-- BONUS / STRETCH - testbench for qpsk_carrier_mixer
-- See that file's header for the important "not yet run through Vivado"
-- caveat before trusting this.
--
-- Expected values independently checked with plain Python (tx = I*cos - Q*sin):
--   run 1: I=10,   Q=5,    cos=6,   sin=8    -> tx = 60 - 40     = 20
--   run 2: I=-4,   Q=7,    cos=3,   sin=-2   -> tx = -12 - (-14) = 2
--   run 3: I=127,  Q=-128, cos=127, sin=-128 -> tx = 16129 - 16384 = -255  (extreme values, headroom check)
--
-- Also confirms valid_out is pipelined 2 cycles behind valid_in (Module
-- 6's control-signal-travels-with-the-data lesson, reused here).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity qpsk_carrier_mixer_tb is
end entity qpsk_carrier_mixer_tb;

architecture sim of qpsk_carrier_mixer_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal valid_in : std_logic := '0';
    signal I_in, Q_in, cos_in, sin_in : std_logic_vector(7 downto 0) := (others => '0');
    signal tx_out    : std_logic_vector(16 downto 0);
    signal valid_out : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.qpsk_carrier_mixer
        generic map (DATA_WIDTH => 8, OUT_WIDTH => 17)
        port map (clk => clk, reset => reset, valid_in => valid_in,
                   I_in => I_in, Q_in => Q_in, cos_in => cos_in, sin_in => sin_in,
                   tx_out => tx_out, valid_out => valid_out);

    stim: process
        procedure run_case(I,Q,c,s,expected : integer; run_name : string) is
        begin
            I_in   <= std_logic_vector(to_signed(I, 8));
            Q_in   <= std_logic_vector(to_signed(Q, 8));
            cos_in <= std_logic_vector(to_signed(c, 8));
            sin_in <= std_logic_vector(to_signed(s, 8));
            valid_in <= '1';
            wait until rising_edge(clk); wait for 1 ns;
            valid_in <= '0';

            -- exactly 2 cycles of latency: stage1 (multiply) then stage2 (subtract)
            if valid_out = '1' then
                report "FAIL: " & run_name & " valid_out asserted too early (1 cycle in)" severity error;
                fail_count <= fail_count + 1;
            end if;
            wait until rising_edge(clk); wait for 1 ns;

            if valid_out /= '1' then
                report "FAIL: " & run_name & " valid_out NOT asserted at the expected 2-cycle latency" severity error;
                fail_count <= fail_count + 1;
            elsif to_integer(signed(tx_out)) = expected then
                report "PASS: " & run_name & "  tx=" & integer'image(to_integer(signed(tx_out)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & run_name & "  expected=" & integer'image(expected) &
                       " got=" & integer'image(to_integer(signed(tx_out)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        run_case(10, 5, 6, 8, 20, "run 1 (I=10,Q=5,cos=6,sin=8)");
        wait until rising_edge(clk); wait for 1 ns;

        run_case(-4, 7, 3, -2, 2, "run 2 (I=-4,Q=7,cos=3,sin=-2)");
        wait until rising_edge(clk); wait for 1 ns;

        run_case(127, -128, 127, -128, -255, "run 3 (extreme values, headroom check)");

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
