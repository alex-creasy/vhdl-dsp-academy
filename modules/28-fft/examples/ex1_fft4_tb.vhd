-- ============================================================
-- Testbench for fft4_radix2.
--
-- Expected values independently verified in Python against cmath's DFT
-- definition (X[k] = sum x[n]*exp(-2j*pi*k*n/4)), and the whole design
-- plus this testbench were then modelled cycle-accurately before either
-- was trusted -- 12 of 12, including the two-cycle latency and the
-- done strobe.
--   run 1: x=(1,2,3,4)  -> X0=10, X1=-2+2j, X2=-2, X3=-2-2j
--   run 2: x=(1,0,0,0)  -> X0=1,  X1=1+0j,  X2=1,  X3=1+0j   (impulse -> flat spectrum)
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fft4_radix2_tb is
end entity fft4_radix2_tb;

architecture sim of fft4_radix2_tb is
    signal clk    : std_logic := '0';
    signal reset  : std_logic := '1';
    signal start  : std_logic := '0';
    signal x0, x1, x2, x3 : std_logic_vector(7 downto 0) := (others => '0');
    signal X0_re, X1_re, X1_im, X2_re, X3_re, X3_im : std_logic_vector(9 downto 0);
    signal done   : std_logic;
begin
    clk <= not clk after 5 ns;

    dut: entity work.fft4_radix2
        generic map (DATA_WIDTH => 8, OUT_WIDTH => 10)
        port map (clk => clk, reset => reset, start => start, x0 => x0, x1 => x1, x2 => x2, x3 => x3,
                   X0_re => X0_re, X1_re => X1_re, X1_im => X1_im,
                   X2_re => X2_re, X3_re => X3_re, X3_im => X3_im, done => done);

    stim: process
        -- Variables, not signals. Twelve checks run back to back with no
        -- wait between them, and twelve signal assignments in one process
        -- execution keep only the last -- so this reported "1/1" for the
        -- whole of its life as a bonus file. The verdict was never wrong;
        -- the count was. A procedure declared here can use these
        -- directly, no parameters needed.
        variable pass_count, fail_count : integer := 0;

        procedure check(actual : std_logic_vector; expected : integer; label_ : string) is
            variable got : integer;
        begin
            got := to_integer(signed(actual));
            if got = expected then
                report "PASS: " & label_ & "  =" & integer'image(got);
                pass_count := pass_count + 1;
            else
                report "FAIL: " & label_ & "  expected=" & integer'image(expected) & " got=" & integer'image(got)
                    severity error;
                fail_count := fail_count + 1;
            end if;
        end procedure;

        procedure wait_for_done is
        begin
            for i in 1 to 8 loop
                wait until rising_edge(clk); wait for 1 ns;
                if done = '1' then exit; end if;
            end loop;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';

        -- run 1: x = (1,2,3,4) -> X0=10, X1=-2+2j, X2=-2, X3=-2-2j
        x0 <= std_logic_vector(to_signed(1, 8));
        x1 <= std_logic_vector(to_signed(2, 8));
        x2 <= std_logic_vector(to_signed(3, 8));
        x3 <= std_logic_vector(to_signed(4, 8));
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done;
        check(X0_re, 10, "run1 X0_re");
        check(X1_re, -2, "run1 X1_re");
        check(X1_im,  2, "run1 X1_im");
        check(X2_re, -2, "run1 X2_re");
        check(X3_re, -2, "run1 X3_re");
        check(X3_im, -2, "run1 X3_im");

        wait until rising_edge(clk); wait for 1 ns;

        -- run 2: impulse x = (1,0,0,0) -> flat spectrum, X[k]=1 for all k
        x0 <= std_logic_vector(to_signed(1, 8));
        x1 <= std_logic_vector(to_signed(0, 8));
        x2 <= std_logic_vector(to_signed(0, 8));
        x3 <= std_logic_vector(to_signed(0, 8));
        start <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        start <= '0';
        wait_for_done;
        check(X0_re, 1, "run2 X0_re (impulse)");
        check(X1_re, 1, "run2 X1_re (impulse)");
        check(X1_im, 0, "run2 X1_im (impulse)");
        check(X2_re, 1, "run2 X2_re (impulse)");
        check(X3_re, 1, "run2 X3_re (impulse)");
        check(X3_im, 0, "run2 X3_im (impulse)");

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
