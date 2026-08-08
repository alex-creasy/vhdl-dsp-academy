-- ============================================================
-- REFERENCE SOLUTION — the output stage of a 4-point FFT
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- Six lines, and not a multiplier among them. That is the point of the
-- exercise: both twiddle factors a 4-point FFT needs are W^0 = 1 and
-- W^1 = -j, and neither costs anything. Multiplying by 1 is nothing;
-- multiplying by -j is a swap and a negate, which in hardware is
-- wiring and an inverter.
--
-- The multipliers arrive at 8 points, where W = e^(-j*pi/4) has
-- irrational real and imaginary parts and there is no way round it.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fft4_stage2 is
    generic (
        MID_WIDTH : integer := 9;
        OUT_WIDTH : integer := 10
    );
    port (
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

    -- Bins 0 and 2: twiddle W^0 = 1, so a plain sum and difference of
    -- the two half-DFTs. Resized to OUT_WIDTH BEFORE the arithmetic, so
    -- the add has somewhere to grow into.
    X0_re <= std_logic_vector(resize(e0_s, OUT_WIDTH) + resize(o0_s, OUT_WIDTH));
    X2_re <= std_logic_vector(resize(e0_s, OUT_WIDTH) - resize(o0_s, OUT_WIDTH));

    -- Bins 1 and 3: twiddle W^1 = -j. O1 is real, so as a complex value
    -- it is (O1, 0); multiplying by -j gives (0, -O1). The real part is
    -- therefore E1 untouched, and the whole twiddle lands in the sign of
    -- the imaginary part.
    X1_re <= std_logic_vector(resize(e1_s, OUT_WIDTH));
    X1_im <= std_logic_vector(-resize(o1_s, OUT_WIDTH));

    -- X3 = conj(X1), which is what the testbench's last check verifies
    -- independently of the expected-value table.
    X3_re <= std_logic_vector(resize(e1_s, OUT_WIDTH));
    X3_im <= std_logic_vector(resize(o1_s, OUT_WIDTH));

end architecture rtl;
