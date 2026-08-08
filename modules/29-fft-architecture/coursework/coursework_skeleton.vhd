-- ============================================================
-- COURSEWORK — a complex multiplier in three real multiplies
--
-- Every butterfly in every FFT contains one of these, so its cost is
-- multiplied by (N/2)·log2(N). At N=1024 that is 5120 complex multiplies
-- per transform. Saving one real multiplier out of four is not a
-- micro-optimisation; it is a quarter of the DSP blocks in the design.
--
-- THE DEFINITION (four multiplies, two adds)
-- ------------------------------------------
--   (a + jb)(c + jd) = (a·c − b·d) + j(a·d + b·c)
--
-- THE KARATSUBA FORM (three multiplies, five adds)
-- ------------------------------------------------
--   k1 = c·(a + b)
--   k2 = a·(d − c)
--   k3 = b·(c + d)
--
--   real = k1 − k3
--   imag = k1 + k2
--
-- Multiply that out on paper before you write any code. It takes two
-- minutes and it is the difference between implementing something you
-- understand and copying something you hope is right.
--
-- WHETHER IT IS A WIN depends entirely on what you have run out of. One
-- fewer DSP block, three more adders. On a DSP-limited design that is
-- free area; on a LUT-limited one it is a loss. Module 27's utilisation
-- report answers an arithmetic question.
--
-- WIDTHS
-- ------
-- Inputs are W bits. The intermediate sums (a+b), (d−c), (c+d) need
-- W+1 bits, so each k is W + (W+1) = 2W+1 bits. The final sums fit in
-- 2W+1 as well -- verified exhaustively over every W=4 input, which is
-- 65536 combinations and takes a second to check.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cmult3 is
    generic (
        W : integer := 8               -- width of each real/imag part
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;

        a_re, a_im : in std_logic_vector(W-1 downto 0);
        b_re, b_im : in std_logic_vector(W-1 downto 0);

        -- Registered, so this can sit in a pipeline. One cycle latency.
        p_re, p_im : out std_logic_vector(2*W downto 0)
    );
end entity cmult3;

architecture rtl of cmult3 is
    constant OUT_W : integer := 2*W + 1;

    signal ar, ai, br, bi : signed(W-1 downto 0);

    -- The three pre-adds. One bit wider than the inputs, because adding
    -- two W-bit values needs W+1 -- Module 5, section 5.11, again.
    signal s_ab : signed(W downto 0);   -- a + b   (i.e. a_re + a_im)
    signal s_dc : signed(W downto 0);   -- d - c   (i.e. b_im - b_re)
    signal s_cd : signed(W downto 0);   -- c + d   (i.e. b_re + b_im)

    -- The three products.
    signal k1, k2, k3 : signed(2*W downto 0);
begin
    ar <= signed(a_re);
    ai <= signed(a_im);
    br <= signed(b_re);
    bi <= signed(b_im);

    -- ---------------------------------------------------------------
    -- TODO 1: the three pre-adds.
    --   Resize both operands to W+1 before adding, or the sum happens
    --   at W bits and wraps for large inputs -- which shows up only for
    --   near-full-scale values, so small test vectors never catch it.
    -- ---------------------------------------------------------------
    s_ab <= (others => '0');
    s_dc <= (others => '0');
    s_cd <= (others => '0');

    -- ---------------------------------------------------------------
    -- TODO 2: the three multiplies.
    --   Each is one W-bit value times one (W+1)-bit value. Signed
    --   multiplication in numeric_std produces the full width
    --   automatically, so the result is already 2W+1 bits -- no resize
    --   needed here, and adding one would be a sign that a width is
    --   wrong somewhere else.
    --
    --   Note which operand is which. k2 is a·(d−c), NOT c·(d−a).
    --   Getting a pairing wrong produces a multiplier that is correct
    --   for real inputs and wrong the moment anything is complex, so
    --   the first FFT stage passes and the second doesn't.
    -- ---------------------------------------------------------------
    k1 <= (others => '0');
    k2 <= (others => '0');
    k3 <= (others => '0');

    -- ---------------------------------------------------------------
    -- TODO 3: register the two outputs.
    --   real = k1 − k3, imag = k1 + k2, cleared on reset.
    -- ---------------------------------------------------------------
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                p_re <= (others => '0');
                p_im <= (others => '0');
            else
                null;  -- TODO
            end if;
        end if;
    end process;

end architecture rtl;
