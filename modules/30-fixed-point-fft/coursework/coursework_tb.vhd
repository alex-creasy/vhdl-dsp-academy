library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for window_mult. Don't edit.
--
-- A constant input makes the output BE the window, which is the whole
-- trick here: feed 1000 and the sixteen outputs are the Hann shape
-- scaled, so every property of the window is directly checkable.
--
-- Four things, and the fourth is the one that catches a design that
-- looks right:
--
--   1. The output sequence matches the window exactly.
--   2. It is symmetric. An asymmetric window puts a small step at every
--      block boundary, and a step is broadband -- it lands in every bin
--      at once, which reads as a raised noise floor rather than as the
--      off-by-one it is.
--   3. Both ends are exactly zero. That is what stops the block
--      boundary being a discontinuity at all.
--   4. `en` low HOLDS the window position. A design that advances
--      regardless produces a perfectly good window applied to the wrong
--      samples, and every downstream spectrum is subtly wrong with
--      nothing to point at.

entity window_mult_tb is
end entity window_mult_tb;

architecture sim of window_mult_tb is
    constant W : integer := 16;
    constant N : integer := 16;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal en    : std_logic := '0';
    signal x_in  : std_logic_vector(W-1 downto 0) := (others => '0');
    signal y_out : std_logic_vector(W-1 downto 0);
    signal valid : std_logic;
    signal idx   : std_logic_vector(3 downto 0);

    type int_array is array (natural range <>) of integer;
    -- 1000 * hann[n], rounded half up. Generated independently.
    constant EXPECT : int_array(0 to 15) := (
          0,  43, 165, 345, 552, 750, 904, 989,
        989, 904, 750, 552, 345, 165,  43,   0);
begin

    clk <= not clk after 5 ns;

    dut: entity work.window_mult
        generic map (W => W, N => N)
        port map (clk => clk, reset => reset, en => en,
                  x_in => x_in, y_out => y_out, valid => valid, idx => idx);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable seq_ok, sym_ok, end_ok, hold_ok, valid_ok : boolean := true;
        variable got  : int_array(0 to 15);
        variable total : integer := 0;
        variable held : integer;
    begin
        x_in <= std_logic_vector(to_signed(1000, W));
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        en    <= '1';

        -- One cycle of latency: the first valid output appears the
        -- cycle after the first enabled input.
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 15 loop
            got(i) := to_integer(signed(y_out));
            total  := total + got(i);
            if got(i) /= EXPECT(i) then
                report "FAIL: sample " & integer'image(i) & " = " &
                       integer'image(got(i)) & ", expected " &
                       integer'image(EXPECT(i)) severity error;
                seq_ok := false;
            end if;
            if valid /= '1' then valid_ok := false; end if;
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        for i in 0 to 7 loop
            if got(i) /= got(15-i) then sym_ok := false; end if;
        end loop;
        if got(0) /= 0 or got(15) /= 0 then end_ok := false; end if;

        if seq_ok then
            report "PASS: the output is the window, sample for sample";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if sym_ok then
            report "PASS: symmetric - no step at the block boundary";
            pass_count := pass_count + 1;
        else
            report "FAIL: the window is not symmetric - check the counter wrap"
                severity error;
            fail_count := fail_count + 1;
        end if;

        if end_ok then
            report "PASS: both ends are exactly zero";
            pass_count := pass_count + 1;
        else
            report "FAIL: the window does not reach zero at its ends" severity error;
            fail_count := fail_count + 1;
        end if;

        if total = 7496 then
            report "PASS: block sum is 7496 - coherent gain 0.469 across 16 samples";
            pass_count := pass_count + 1;
        else
            report "FAIL: block sum is " & integer'image(total) &
                   ", expected 7496" severity error;
            fail_count := fail_count + 1;
        end if;

        if valid_ok then
            report "PASS: valid was high for every windowed sample";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- en low must FREEZE the window position, not merely pause the
        -- output. This is the check that separates a correct design from
        -- one that is right only while nothing ever stalls.
        en   <= '0';
        held := to_integer(unsigned(idx));
        for i in 1 to 4 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(unsigned(idx)) /= held then hold_ok := false; end if;
            if valid /= '0' then valid_ok := false; end if;
        end loop;

        if hold_ok then
            report "PASS: en low holds the window position";
            pass_count := pass_count + 1;
        else
            report "FAIL: the window advanced while en was low - the window " &
                   "would be applied to the wrong samples" severity error;
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" &
                   integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " &
                   integer'image(pass_count) & " passing" severity error;
        end if;
        std.env.stop;
        wait;
    end process;

end architecture sim;
