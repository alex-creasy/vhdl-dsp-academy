library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Adds two Q2.6 signed values (8 bits: 2 integer incl. sign, 6 fractional)
-- and widens the output to Q3.6 (9 bits) - one extra integer bit - so the
-- result can NEVER overflow, no matter what the inputs are. This is the
-- "just make it wider" strategy for handling bit growth: safe, but the
-- output width keeps growing every time you add another stage, which is
-- exactly why the coursework explores the alternative (saturate instead
-- of widen) for cases where the output width is fixed by what comes next.

entity fixed_add_widen is
    port (
        a, b : in  std_logic_vector(7 downto 0);  -- Q2.6 signed
        sum  : out std_logic_vector(8 downto 0)   -- Q3.6 signed, one bit wider
    );
end entity fixed_add_widen;

architecture rtl of fixed_add_widen is
    signal a_s, b_s : signed(7 downto 0);
    signal sum_s    : signed(8 downto 0);
begin
    a_s <= signed(a);
    b_s <= signed(b);

    -- resize() sign-extends before adding, so the extra bit of headroom is
    -- genuinely available to absorb any possible overflow from the add.
    sum_s <= resize(a_s, 9) + resize(b_s, 9);

    sum <= std_logic_vector(sum_s);
end architecture rtl;
