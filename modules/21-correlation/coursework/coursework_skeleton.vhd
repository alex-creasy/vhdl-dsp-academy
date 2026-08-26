-- ============================================================
-- COURSEWORK - a matched filter for a Barker-7 code
--
-- Module 31's receiver hunted for a comma by comparing a shift register
-- against a constant. That works when the bits arrive perfectly. This
-- is what you use when they do not.
--
-- CORRELATION IS A FIR FILTER
-- ---------------------------
-- Cross-correlating a signal with a known pattern p is
--
--     r[n] = sum_k x[n+k] * p[k]
--
-- and convolution -- Module 11's FIR -- is
--
--     y[n] = sum_k x[n-k] * h[k]
--
-- The two are the same operation with the coefficients REVERSED. So a
-- correlator is not a new kind of hardware; it is a FIR filter whose
-- coefficients are the pattern, backwards.
--
--     h[k] = p[N-1-k]
--
-- That is the whole of section 21.2, and it means everything Module 11
-- taught about FIR structure applies unchanged.
--
-- THE CODE
-- --------
-- Barker-7:  +1 +1 +1 -1 -1 +1 -1
--
-- Barker codes are chosen for one property: correlate one against
-- itself at any non-zero lag and the answer is 0 or -1, while at zero
-- lag it is N. A sharp peak and almost nothing else, which is exactly
-- what "find where this pattern is" needs.
--
-- NO MULTIPLIERS
-- --------------
-- Every coefficient is +1 or -1, so each tap is an add or a subtract.
-- Seven adders and no DSP blocks at all -- the same theme as Module 13's
-- CIC, Module 16's 4-point FFT and Module 1's LUTs. A great deal of
-- signal processing turns out to be addition once you choose the
-- constants well.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity barker_correlator is
    generic (
        W : integer := 8;          -- input sample width
        N : integer := 7           -- code length
    );
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        x_in   : in  std_logic_vector(W-1 downto 0);   -- +1 / -1 as +/-1
        corr   : out std_logic_vector(W+3 downto 0);   -- room for 7x
        detect : out std_logic                          -- high on the peak
    );
end entity barker_correlator;

architecture rtl of barker_correlator is
    -- The pattern, and the filter coefficients, which are the pattern
    -- reversed. Barker-7 happens to be almost symmetric, so write both
    -- out and satisfy yourself which is which before relying on it.
    type code_t is array (0 to 6) of integer;
    constant P : code_t := ( 1,  1,  1, -1, -1,  1, -1);   -- the code
    constant H : code_t := (-1,  1, -1, -1,  1,  1,  1);   -- P reversed

    type delay_t is array (0 to 6) of signed(W-1 downto 0);
    signal d : delay_t := (others => (others => '0'));

    -- Detection threshold. 7 is a perfect match; 5 still detects a code
    -- with one symbol corrupted, which is the point of using a code at
    -- all rather than a bare pattern comparison.
    constant THRESHOLD : integer := 5;
begin

    -- ---------------------------------------------------------------
    -- TODO 1: the delay line. Same shape as Module 11's, and Module 19's.
    -- ---------------------------------------------------------------
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                d <= (others => (others => '0'));
            else
                null;  -- TODO
            end if;
        end if;
    end process;

    -- ---------------------------------------------------------------
    -- TODO 2: the correlation sum.
    --   sum of H(k) * d(k). Every H(k) is +1 or -1, so if you write it
    --   as a multiply the synthesis tool will reduce it to an add or a
    --   subtract -- but it is worth writing at least one version as an
    --   explicit add/subtract to see that there is no multiplier here.
    -- ---------------------------------------------------------------
    corr <= (others => '0');

    -- ---------------------------------------------------------------
    -- TODO 3: detect.
    --   High when the correlation reaches THRESHOLD. Combinational is
    --   fine; the testbench samples it alongside corr.
    --
    --   Note it is a threshold and not an equality. Requiring exactly 7
    --   works in simulation and fails on the first real signal, because
    --   real samples are not exactly +/-1.
    -- ---------------------------------------------------------------
    detect <= '0';

end architecture rtl;
