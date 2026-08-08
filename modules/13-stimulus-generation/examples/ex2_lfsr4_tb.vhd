library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Verifies the full 15-state cycle matches the hand-derived sequence
-- exactly, AND explicitly checks the all-zero state never appears
-- (the lockup gotcha from the design file's comments).

entity lfsr4_tb is
end entity lfsr4_tb;

architecture sim of lfsr4_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal lfsr_out : std_logic_vector(3 downto 0);

    type int_array is array (natural range <>) of integer;
    -- hand-verified: 8 -> 12 -> 14 -> 15 -> 7 -> 11 -> 5 -> 10 -> 13 -> 6 -> 3 -> 9 -> 4 -> 2 -> 1 -> back to 8
    constant expected : int_array(0 to 14) := (12, 14, 15, 7, 11, 5, 10, 13, 6, 3, 9, 4, 2, 1, 8);
begin
    clk <= not clk after 5 ns;

    dut: entity work.lfsr4
        port map (clk => clk, reset => reset, lfsr_out => lfsr_out);

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';

        if to_integer(unsigned(lfsr_out)) = 8 then
            report "PASS: seed state = 8";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected seed=8, got " & integer'image(to_integer(unsigned(lfsr_out))) severity error;
            fail_count := fail_count + 1;
        end if;

        for i in 0 to 14 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(unsigned(lfsr_out)) = expected(i) then
                report "PASS: step " & integer'image(i+1) & "  state=" & integer'image(to_integer(unsigned(lfsr_out)));
                pass_count := pass_count + 1;
            else
                report "FAIL: step " & integer'image(i+1) & "  expected=" & integer'image(expected(i)) &
                       " got=" & integer'image(to_integer(unsigned(lfsr_out)))
                    severity error;
                fail_count := fail_count + 1;
            end if;

            if unsigned(lfsr_out) = 0 then
                report "FAIL: LFSR reached the all-zero lockup state!" severity error;
                fail_count := fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ") -- full 15-state cycle confirmed, no lockup" severity note;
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
