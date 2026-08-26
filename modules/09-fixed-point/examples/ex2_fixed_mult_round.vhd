library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Multiplies two Q1.7 signed values (range approx. -1.0 to +0.9921875)
-- and rounds (round-half-up) back down to Q1.7, rather than just
-- truncating - truncation alone introduces a consistent downward bias
-- across many operations, which matters a lot once you're chaining dozens
-- of multiplies together in a filter (Module 11 onward).
--
-- KNOWN LIMITATION, LEFT IN DELIBERATELY: this does NOT saturate. The
-- input pair a = b = -1.0 (raw -128, -128) produces a true product of
-- +1.0, which cannot be represented in Q1.7 (max ~0.9921875) - the
-- hardware here will silently wrap that case to -1.0 instead, which is a
-- well-known, real fixed-point gotcha. See the app for why, and the
-- coursework for the saturating fix.

entity fixed_mult_round is
    port (
        a, b   : in  std_logic_vector(7 downto 0);  -- Q1.7 signed
        result : out std_logic_vector(7 downto 0)   -- Q1.7 signed, rounded
    );
end entity fixed_mult_round;

architecture rtl of fixed_mult_round is
    signal a_s, b_s     : signed(7 downto 0);
    signal product_full : signed(15 downto 0);  -- Q2.14: (1+1) integer, (7+7) fractional bits
    signal rounded_full : signed(15 downto 0);
begin
    a_s <= signed(a);
    b_s <= signed(b);

    product_full <= a_s * b_s;                        -- numeric_std auto-widens: 8x8 -> 16 bits
    rounded_full <= product_full + to_signed(64, 16);  -- add half an output-LSB (2^6): round-half-up

    -- drop the redundant extra integer bit (15) and the 7 fractional bits
    -- being rounded away, leaving Q1.7 (8 bits): bits 14 downto 7
    result <= std_logic_vector(rounded_full(14 downto 7));
end architecture rtl;
