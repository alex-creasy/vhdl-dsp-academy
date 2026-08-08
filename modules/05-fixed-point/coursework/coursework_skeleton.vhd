-- ============================================================
-- COURSEWORK: Q1.7 Saturating Adder
-- Module 05 - Fixed-Point Number Representation
--
-- Example 1 handled overflow by WIDENING the output by one bit, so it
-- could never overflow. That's not always an option - often the next
-- stage in a pipeline expects a fixed width. This exercise solves the
-- other standard approach: keep the output the same width as the inputs,
-- and SATURATE (clamp) instead of overflowing when the true sum doesn't
-- fit.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_add_saturate is
    port (
        a, b : in  std_logic_vector(7 downto 0);  -- Q1.7 signed
        sum  : out std_logic_vector(7 downto 0)   -- Q1.7 signed, SATURATED on overflow
    );
end entity fixed_add_saturate;

architecture rtl of fixed_add_saturate is
    signal a_s, b_s  : signed(7 downto 0);
    signal sum_wide  : signed(8 downto 0);  -- 9 bits: enough headroom to DETECT an overflow
begin
    a_s <= signed(a);
    b_s <= signed(b);
    sum_wide <= resize(a_s, 9) + resize(b_s, 9);  -- given: this part is identical to Example 1

    process (sum_wide)
    begin
        -- TODO: Q1.7 signed range is -128 to 127.
        --
        -- if sum_wide > 127 then
        --     sum should saturate to the maximum: 127  (x"7F")
        -- elsif sum_wide < -128 then
        --     sum should saturate to the minimum: -128  (x"80")
        -- else
        --     sum should just be the lower 8 bits of sum_wide, unchanged
        --
        -- Hint: sum_wide is a `signed`, so you can compare it directly
        -- against integer literals (sum_wide > 127) without extra casts.
        -- To assign the "no overflow" case: sum <= std_logic_vector(sum_wide(7 downto 0));

    end process;
end architecture rtl;
