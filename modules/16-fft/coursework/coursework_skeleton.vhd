-- ============================================================
-- COURSEWORK - the output stage of a 4-point FFT
--
-- Stage 1 is given: it splits the input by index parity and computes
-- two 2-point DFTs.
--
--     E0 = x0 + x2      O0 = x1 + x3
--     E1 = x0 - x2      O1 = x1 - x3
--
-- Your job is stage 2 -- combining those four numbers into the four
-- frequency bins, applying the twiddle factors.
--
-- THE ONLY TWO TWIDDLES A 4-POINT FFT NEEDS
-- -----------------------------------------
--   W^0 =  1   ->  multiply by one. Not a multiplier; nothing at all.
--   W^1 = -j   ->  multiply by -j.
--
-- That second one is the whole exercise, so work it out rather than
-- looking it up. For a complex number (re + j*im):
--
--     -j * (re + j*im)  =  -j*re  -  j*j*im
--                       =  -j*re  +  im            (since j*j = -1)
--                       =  im  -  j*re
--
-- So (re, im) becomes (im, -re): a SWAP and a NEGATE. No multiplier.
-- This is the same theme as Module 12's leaky integrator and Module 13's
-- CIC -- the arithmetic that looks expensive turns out to be wiring.
--
-- THE FOUR BINS
-- -------------
-- For a real-valued input, with E1 real and O1 real:
--
--     X0 = E0 + O0                (purely real)
--     X2 = E0 - O0                (purely real)
--     X1 = E1 + (-j)*O1           -> (re, im) = ( E1, -O1 )
--     X3 = E1 - (-j)*O1           -> (re, im) = ( E1,  O1 )
--
-- Check X1 against the swap-and-negate rule above before writing any
-- code: O1 is real, so as a complex number it is (O1, 0), and -j times
-- that is (0, -O1). Adding E1 gives (E1, -O1). It agrees.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fft4_stage2 is
    generic (
        MID_WIDTH : integer := 9;    -- width of E0/E1/O0/O1
        OUT_WIDTH : integer := 10    -- one more bit: this stage adds again
    );
    port (
        -- Stage 1's outputs, already registered.
        e0, e1, o0, o1 : in  std_logic_vector(MID_WIDTH-1 downto 0);

        X0_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X1_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X1_im : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X2_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X3_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X3_im : out std_logic_vector(OUT_WIDTH-1 downto 0)
    );
end entity fft4_stage2;

architecture rtl of fft4_stage2 is
    signal e0_s, e1_s, o0_s, o1_s : signed(MID_WIDTH-1 downto 0);
begin
    e0_s <= signed(e0);
    e1_s <= signed(e1);
    o0_s <= signed(o0);
    o1_s <= signed(o1);

    -- TODO 1: bin 0. The sum of the two half-DFTs.
    --   Resize both to OUT_WIDTH before adding, or the add happens at
    --   MID_WIDTH and overflows for large inputs -- the same rule as
    --   Module 9 section 9.11.
    X0_re <= (others => '0');

    -- TODO 2: bin 2. The difference.
    X2_re <= (others => '0');

    -- TODO 3 and 4: bin 1, real and imaginary parts.
    --   One of these is a plain resize. The other is a resize AND a
    --   negation, and getting the sign backwards here is the single
    --   most common way to get a wrong FFT: the spectrum comes out
    --   mirrored, every magnitude is still correct, and nothing looks
    --   broken until you try to reconstruct the signal.
    X1_re <= (others => '0');
    X1_im <= (others => '0');

    -- TODO 5 and 6: bin 3.
    --   For a real input, X3 is the complex conjugate of X1. If your
    --   answer doesn't have that property, one of the four is wrong.
    X3_re <= (others => '0');
    X3_im <= (others => '0');

end architecture rtl;
