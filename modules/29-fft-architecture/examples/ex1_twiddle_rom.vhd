-- ============================================================
-- ex1_twiddle_rom.vhd
--
-- A twiddle table for a 16-point FFT that stores a QUARTER of the
-- circle and reconstructs the rest.
--
-- N=16 is small enough to check every entry by hand, and the structure
-- is exactly what a 1024-point core uses -- the only difference is the
-- size of the stored table.
--
-- THE SYMMETRY BEING EXPLOITED
-- ----------------------------
-- W^k = e^(-j*2*pi*k/16) = cos(2*pi*k/16) - j*sin(2*pi*k/16)
--
-- Walk k from 0 to 15 and the point goes clockwise round the unit
-- circle. Only the first quadrant (k = 0..3) is stored. For the rest:
--
--   k in  4.. 7 : W^k = -j * W^(k-4)   -> (re,im) = ( im, -re ) of it
--   k in  8..11 : W^k = -1 * W^(k-8)   -> negate both
--   k in 12..15 : W^k = +j * W^(k-12)  -> (re,im) = (-im,  re ) of it
--
-- Every one of those is a swap and/or a sign. No arithmetic, no ROM.
--
-- Multiplying by -j sending (re,im) to (im,-re) is the same identity
-- Module 28's coursework derives; here it is being used to SHRINK A
-- TABLE rather than to skip a multiplier, which is a good illustration
-- of how few genuinely different ideas there are in this subject.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity twiddle_rom is
    generic (
        W : integer := 16      -- Q1.15
    );
    port (
        clk   : in  std_logic;
        k     : in  std_logic_vector(3 downto 0);   -- 0..15
        w_re  : out std_logic_vector(W-1 downto 0);
        w_im  : out std_logic_vector(W-1 downto 0)
    );
end entity twiddle_rom;

architecture rtl of twiddle_rom is
    -- Only the first quadrant. Generated from cos/sin in Python and
    -- rounded to Q1.15; the testbench checks all sixteen reconstructed
    -- values against the same independent source.
    type quad_t is array (0 to 3) of integer;
    constant Q_RE : quad_t := ( 32767,  30274,  23170,  12540);
    constant Q_IM : quad_t := (     0, -12540, -23170, -30274);

    signal idx  : integer range 0 to 15;
    signal quad : integer range 0 to 3;
    signal pos  : integer range 0 to 3;

    signal base_re, base_im : signed(W-1 downto 0);
begin
    idx  <= to_integer(unsigned(k));
    quad <= idx / 4;        -- which quadrant: the top two bits
    pos  <= idx mod 4;      -- position within it: the bottom two

    base_re <= to_signed(Q_RE(pos), W);
    base_im <= to_signed(Q_IM(pos), W);

    -- Registered output: a real ROM has a registered read port
    -- (Module 22), and pretending otherwise here would teach the wrong
    -- shape of pipeline.
    process (clk)
    begin
        if rising_edge(clk) then
            case quad is
                when 0 =>
                    -- Stored directly.
                    w_re <= std_logic_vector(base_re);
                    w_im <= std_logic_vector(base_im);
                when 1 =>
                    -- Multiply by -j: (re, im) -> (im, -re)
                    w_re <= std_logic_vector(base_im);
                    w_im <= std_logic_vector(-base_re);
                when 2 =>
                    -- Multiply by -1: negate both.
                    w_re <= std_logic_vector(-base_re);
                    w_im <= std_logic_vector(-base_im);
                when others =>
                    -- Multiply by +j: (re, im) -> (-im, re)
                    w_re <= std_logic_vector(-base_im);
                    w_im <= std_logic_vector(base_re);
            end case;
        end if;
    end process;

end architecture rtl;

-- One asymmetry worth knowing about, and the reason the testbench
-- tolerates a difference of 1 on exactly two entries.
--
-- Q1.15 runs from -32768 to +32767: it can represent -1.0 exactly and
-- +1.0 not at all (Module 5, section 5.1). W^0 is +1.0, which rounds
-- DOWN to 32767; W^8 is -1.0, which is exact. Negating the stored
-- 32767 gives -32767, one code away from the -32768 a directly-computed
-- table would hold.
--
-- That is a real, unavoidable consequence of two's complement being
-- asymmetric, not a bug in the reconstruction -- and it is exactly the
-- kind of one-LSB discrepancy that gets "fixed" by someone who hasn't
-- worked out where it comes from.
