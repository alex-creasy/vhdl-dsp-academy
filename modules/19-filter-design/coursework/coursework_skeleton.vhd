-- ============================================================
-- COURSEWORK - design a lowpass filter, then build it
--
-- Every filter in this course so far arrived with its coefficients
-- already chosen. [1,2,1] appeared in Module 11 as if it had always
-- existed. This is where they come from.
--
-- THE SPECIFICATION
-- -----------------
--   9 taps, symmetric (so the phase is linear)
--   cutoff at fs/4, meaning the gain there should be about 0.5
--   DC gain exactly 1.0
--   at fs/2, at least 20 dB down
--
-- THE METHOD (windowed sinc - section 19.3)
-- -----------------------------------------
--   1. The ideal lowpass impulse response is a sinc:
--
--          h_ideal[n] = 2*fc * sinc(2*fc*(n - M))
--
--      with fc = 0.25, M = (N-1)/2 = 4, and sinc(x) = sin(pi*x)/(pi*x),
--      taking sinc(0) = 1. The shift by M is what makes it causal.
--
--   2. Multiply by a window. Truncating the sinc abruptly IS a
--      rectangular window, and Module 18 says exactly what that does to
--      a spectrum. Use Hamming:
--
--          w[n] = 0.54 - 0.46*cos(2*pi*n/(N-1))
--
--   3. Scale to Q1.15 and force the sum to 32768, so the DC gain is
--      exactly 1.0 rather than approximately 1.0.
--
-- Do this on paper or in Python. It is nine numbers and it takes ten
-- minutes, and the ten minutes are the exercise -- typing in an answer
-- you were given teaches nothing that Module 11 did not already cover.
--
-- THE ANSWER IS CHECKED AGAINST THE SPEC, NOT AGAINST A TABLE.
-- The testbench measures the actual gain at DC, fs/4 and fs/2 by
-- driving the filter and looking at what comes out. Any coefficient set
-- meeting the specification passes -- including one you derived by a
-- different route, or a better one.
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

    -- ---------------------------------------------------------------
    -- TODO 1: your nine Q1.15 coefficients.
    --
    --   They must be symmetric -- h(n) = h(N-1-n) -- or the phase stops
    --   being linear and different frequencies get delayed by different
    --   amounts. The testbench checks this directly, because a filter
    --   with the right magnitude response and the wrong phase looks
    --   correct on every amplitude measurement you can make.
    --
    --   They must sum to exactly 32768. That is the DC gain being 1.0,
    --   and "approximately 1.0" means a slow drift in anything that
    --   integrates the output.
    -- ---------------------------------------------------------------
    constant H : coeff_t := (0, 0, 0, 0, 0, 0, 0, 0, 0);

    type delay_t is array (0 to 8) of signed(W-1 downto 0);
    signal d : delay_t := (others => (others => '0'));

    signal acc : signed(W+16 downto 0);
begin

    -- The delay line. Given, because Module 11 covered it.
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

    -- ---------------------------------------------------------------
    -- TODO 2: the multiply-accumulate.
    --   Sum of H(k) * d(k) over all nine taps, at full width.
    --   A `for` loop inside a process with a variable accumulator is
    --   the clearest way; watch that the variable is wide enough for
    --   nine products before any of them are added.
    -- ---------------------------------------------------------------
    process (d)
        variable a : signed(W+16 downto 0);
    begin
        a := (others => '0');
        -- TODO
        acc <= a;
    end process;

    -- ---------------------------------------------------------------
    -- TODO 3: round and rescale to W bits.
    --   Q1.15 coefficients mean the sum is 15 bits too big. Add 2**14
    --   and shift right 15, as in Module 18 -- and for the same reason,
    --   since most of these coefficients are positive too.
    -- ---------------------------------------------------------------
    y_out <= (others => '0');

end architecture rtl;
