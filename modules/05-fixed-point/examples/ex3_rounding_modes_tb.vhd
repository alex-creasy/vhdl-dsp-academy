library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for rounding_modes.
--
-- The interesting part is that this does not check individual results
-- against a table. It sweeps EVERY input across two whole output codes
-- and accumulates the total error of each mode, because bias is a
-- property of the distribution, not of any one sample. One rounding is
-- never wrong by more than an LSB; the question is whether the errors
-- cancel, and that only shows up in the sum.
--
-- The three totals below are hand-derivable, which is why they are
-- asserted exactly rather than within a tolerance. Errors are counted
-- in input units, i.e. 256ths of an output LSB.

entity rounding_modes_tb is
end entity rounding_modes_tb;

architecture sim of rounding_modes_tb is
    constant W    : integer := 16;
    constant DROP : integer := 8;
    constant OUT_W: integer := W - DROP;

    signal x         : std_logic_vector(W-1 downto 0) := (others => '0');
    signal y_trunc   : std_logic_vector(OUT_W-1 downto 0);
    signal y_half_up : std_logic_vector(OUT_W-1 downto 0);
    signal y_conv    : std_logic_vector(OUT_W-1 downto 0);

    -- Sum over x = 0 .. 511 of (rounded * 256 - x):
    --
    --   truncation   every input rounds DOWN by its own remainder, so the
    --                total is -(0+1+...+255) twice = -65280, a mean of
    --                -0.498 output LSB. Half an LSB, every sample, forever.
    --   half up      the errors cancel except at the exact midpoint, which
    --                always goes up: +128 per output code, +256 over two.
    --   convergent   the midpoint goes down for the even code and up for
    --                the odd one, so even that residue cancels. Exactly 0.
    constant EXPECT_TRUNC : integer := -65280;
    constant EXPECT_HALF  : integer := 256;
    constant EXPECT_CONV  : integer := 0;
begin

    dut: entity work.rounding_modes
        generic map (W => W, DROP => DROP)
        port map (x => x, y_trunc => y_trunc,
                  y_half_up => y_half_up, y_conv => y_conv);

    stim: process
        variable sum_t, sum_h, sum_c : integer := 0;
        variable pass_count, fail_count : integer := 0;

        -- One check of a single value, used for the negative cases.
        procedure expect(name : string; got : integer; want : integer) is
        begin
            if got = want then
                report "PASS: " & name;
                pass_count := pass_count + 1;
            else
                report "FAIL: " & name & " -- got " & integer'image(got) &
                       ", expected " & integer'image(want) severity error;
                fail_count := fail_count + 1;
            end if;
        end procedure;
    begin
        -- ---- exhaustive sweep across two output codes ----------------
        for i in 0 to 511 loop
            x <= std_logic_vector(to_signed(i, W));
            wait for 1 ns;
            sum_t := sum_t + to_integer(signed(y_trunc))   * 2**DROP - i;
            sum_h := sum_h + to_integer(signed(y_half_up)) * 2**DROP - i;
            sum_c := sum_c + to_integer(signed(y_conv))    * 2**DROP - i;
        end loop;

        expect("truncation accumulates a half-LSB downward bias", sum_t, EXPECT_TRUNC);
        expect("round-half-up leaves only the tie, +1/2 LSB per code", sum_h, EXPECT_HALF);
        expect("convergent rounding is exactly unbiased", sum_c, EXPECT_CONV);

        -- ---- truncation is FLOOR, not chop-toward-zero ---------------
        -- -1 is a hair below zero. Truncation sends it to -1, a whole
        -- output LSB away, because floor rounds toward minus infinity.
        -- Anyone expecting C-style integer division gets a surprise here.
        x <= std_logic_vector(to_signed(-1, W));
        wait for 1 ns;
        expect("truncating -1/256 gives -1, not 0", to_integer(signed(y_trunc)), -1);
        expect("...while round-half-up gives 0",    to_integer(signed(y_half_up)), 0);

        x <= std_logic_vector(to_signed(-257, W));
        wait for 1 ns;
        expect("truncating -1.004 gives -2",         to_integer(signed(y_trunc)), -2);
        expect("...while round-half-up gives -1",    to_integer(signed(y_half_up)), -1);

        -- ---- ties go to the even neighbour ---------------------------
        x <= std_logic_vector(to_signed(128, W));       -- exactly +0.5
        wait for 1 ns;
        expect("+0.5 rounds half-up to 1",           to_integer(signed(y_half_up)), 1);
        expect("+0.5 rounds convergent to 0 (even)", to_integer(signed(y_conv)), 0);

        x <= std_logic_vector(to_signed(384, W));       -- exactly +1.5
        wait for 1 ns;
        expect("+1.5 rounds half-up to 2",           to_integer(signed(y_half_up)), 2);
        expect("+1.5 rounds convergent to 2 (even)", to_integer(signed(y_conv)), 2);

        x <= std_logic_vector(to_signed(-384, W));      -- exactly -1.5
        wait for 1 ns;
        expect("-1.5 rounds half-up to -1",           to_integer(signed(y_half_up)), -1);
        expect("-1.5 rounds convergent to -2 (even)", to_integer(signed(y_conv)), -2);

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
