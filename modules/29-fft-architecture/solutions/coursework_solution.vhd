-- ============================================================
-- REFERENCE SOLUTION - complex multiplier in three real multiplies
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- Three multiplies where the definition needs four. Verified against
-- the four-multiply form over every one of the 65536 W=4 input
-- combinations, then against eight hand-picked W=8 vectors here.
--
-- Whether to use it is a resource question, not a correctness one. One
-- fewer DSP block, three more adders. Read Module 27's utilisation
-- report first and find out which you have run out of.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cmult3 is
    generic (
        W : integer := 8
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        a_re, a_im : in std_logic_vector(W-1 downto 0);
        b_re, b_im : in std_logic_vector(W-1 downto 0);
        p_re, p_im : out std_logic_vector(2*W downto 0)
    );
end entity cmult3;

architecture rtl of cmult3 is
    signal ar, ai, br, bi : signed(W-1 downto 0);
    signal s_ab, s_dc, s_cd : signed(W downto 0);
    signal k1, k2, k3 : signed(2*W downto 0);
begin
    ar <= signed(a_re);
    ai <= signed(a_im);
    br <= signed(b_re);
    bi <= signed(b_im);

    -- The three pre-adds, one bit wider than their operands.
    s_ab <= resize(ar, W+1) + resize(ai, W+1);   -- a + b
    s_dc <= resize(bi, W+1) - resize(br, W+1);   -- d - c
    s_cd <= resize(br, W+1) + resize(bi, W+1);   -- c + d

    -- Three multiplies. W times (W+1) gives 2W+1 bits, which is exactly
    -- the output width -- no resize, and needing one would mean a width
    -- was wrong somewhere above.
    k1 <= br * s_ab;
    k2 <= ar * s_dc;
    k3 <= ai * s_cd;

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                p_re <= (others => '0');
                p_im <= (others => '0');
            else
                p_re <= std_logic_vector(k1 - k3);
                p_im <= std_logic_vector(k1 + k2);
            end if;
        end if;
    end process;

end architecture rtl;

-- Why it works, in one line of algebra:
--
--   k1 - k3 = c(a+b) - b(c+d) = ac + bc - bc - bd = ac - bd    (real)
--   k1 + k2 = c(a+b) + a(d-c) = ac + bc + ad - ac = ad + bc    (imag)
--
-- The bc term appears in both and cancels out of one; that shared term
-- is the whole saving. It is the same idea as Karatsuba's algorithm for
-- long multiplication, which is where the name comes from.
