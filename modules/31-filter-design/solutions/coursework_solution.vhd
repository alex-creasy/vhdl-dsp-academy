-- ============================================================
-- REFERENCE SOLUTION - a 9-tap windowed-sinc lowpass
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- The coefficients, derived exactly as section 31.3 describes:
--
--   n   sinc term    Hamming    product    Q1.15
--   0   -0.00000     0.080      -0.00000       0
--   1   -0.10610     0.215      -0.02278    -743
--   2    0.00000     0.540       0.00000       0
--   3    0.31831     0.865       0.27542    8978
--   4    0.50000     1.000       0.50000   16298
--   5    0.31831     0.865       0.27542    8978
--   6    0.00000     0.540       0.00000       0
--   7   -0.10610     0.215      -0.02278    -743
--   8   -0.00000     0.080      -0.00000       0
--
-- The raw sum came to 1.00528, so everything was scaled by
-- 32768/1.00528 and the centre tap absorbed the rounding error to make
-- the sum exactly 32768. That last step is not cosmetic: a DC gain of
-- 1.005 is a 0.5% error that anything downstream integrating the signal
-- will accumulate without bound.
--
-- Note the three zeros. At fc = fs/4 the sinc's nulls land exactly on
-- n = 2 and n = 6, so those taps cost nothing -- a 9-tap filter that
-- needs 5 multipliers, and with symmetry exploited, only 3. Choosing a
-- cutoff at a convenient fraction of fs is worth real hardware.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity lowpass9 is
    generic (
        W : integer := 16;
        N : integer := 9
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        x_in  : in  std_logic_vector(W-1 downto 0);
        y_out : out std_logic_vector(W-1 downto 0)
    );
end entity lowpass9;

architecture rtl of lowpass9 is
    type coeff_t is array (0 to 8) of integer;
    constant H : coeff_t := (0, -743, 0, 8978, 16298, 8978, 0, -743, 0);

    type delay_t is array (0 to 8) of signed(W-1 downto 0);
    signal d : delay_t := (others => (others => '0'));
    signal acc : signed(W+16 downto 0);
begin

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                d <= (others => (others => '0'));
            else
                d(0) <= signed(x_in);
                for k in 1 to N-1 loop
                    d(k) <= d(k-1);
                end loop;
            end if;
        end if;
    end process;

    process (d)
        variable a : signed(W+16 downto 0);
    begin
        a := (others => '0');
        for k in 0 to N-1 loop
            a := a + resize(d(k) * to_signed(H(k), 17), W+17);
        end loop;
        acc <= a;
    end process;

    y_out <= std_logic_vector(
                 resize(shift_right(acc + to_signed(2**14, W+17), 15), W));

end architecture rtl;
