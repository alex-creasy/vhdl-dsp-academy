-- ============================================================
-- ex3_rounding_modes.vhd
--
-- The same wide value, narrowed three different ways. Purely
-- combinational, so the whole input space can be swept and the bias of
-- each mode MEASURED rather than asserted.
--
-- The input is W bits; DROP low bits are discarded to leave W-DROP.
-- With the defaults that's a Q9.7 value narrowed to Q8.0 -- or, in the
-- shape you actually meet it, the low half of a multiplier's output
-- being thrown away.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity rounding_modes is
    generic (
        W    : integer := 16;   -- input width
        DROP : integer := 8     -- how many low bits to discard
    );
    port (
        x         : in  std_logic_vector(W-1 downto 0);
        y_trunc   : out std_logic_vector(W-DROP-1 downto 0);
        y_half_up : out std_logic_vector(W-DROP-1 downto 0);
        y_conv    : out std_logic_vector(W-DROP-1 downto 0)
    );
end entity rounding_modes;

architecture rtl of rounding_modes is
    -- Half an output LSB, expressed in input units.
    constant HALF : integer := 2**(DROP-1);
begin

    process(x)
        variable xs   : signed(W-1 downto 0);
        variable wide : signed(W downto 0);   -- one spare bit for the add
    begin
        xs := signed(x);

        -- ---- Truncation -------------------------------------------
        -- Just drop the low bits. Note what this actually is: in two's
        -- complement, discarding low bits is FLOOR -- it rounds toward
        -- minus infinity, NOT toward zero. -0.004 truncates to -1, not
        -- to 0. That asymmetry is exactly why the bias is systematic
        -- rather than averaging out over positive and negative inputs.
        y_trunc <= std_logic_vector(xs(W-1 downto DROP));

        -- ---- Round half up ----------------------------------------
        -- Add half an output LSB, then floor. Everything below the
        -- midpoint still rounds down, everything above rounds up, and
        -- an exact half always goes up.
        wide := resize(xs, W+1) + to_signed(HALF, W+1);
        y_half_up <= std_logic_vector(wide(W-1 downto DROP));

        -- ---- Convergent (round half to even) ----------------------
        -- Add one LESS than half, then add 1 more only when the output
        -- code would be odd. Away from the midpoint that changes
        -- nothing; exactly at the midpoint it sends the result to
        -- whichever neighbour is even, so ties go up half the time and
        -- down half the time instead of always up.
        --
        -- xs(DROP) is the low bit of the output code -- '1' means the
        -- value below the midpoint is odd, so the tie must round up.
        wide := resize(xs, W+1) + to_signed(HALF - 1, W+1);
        if xs(DROP) = '1' then
            wide := wide + 1;
        end if;
        y_conv <= std_logic_vector(wide(W-1 downto DROP));
    end process;

end architecture rtl;

-- Not handled, deliberately, and for the same reason Example 2 doesn't
-- handle -1.0 x -1.0: rounding the very top of the input range up
-- produces a code that doesn't fit the output, and it wraps. Saturating
-- it is the coursework's job in this module; keeping it out of here
-- leaves three rounding modes side by side with nothing else in the way.
