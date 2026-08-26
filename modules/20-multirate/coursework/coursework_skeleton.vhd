-- ============================================================
-- COURSEWORK - a polyphase decimate-by-2 filter
--
-- Module 13's CIC changed sample rate with no multipliers, which is
-- wonderful and has a shape you cannot choose. This is the other way:
-- an ordinary FIR, arranged so it does not waste its time.
--
-- THE WASTE
-- ---------
-- The obvious decimate-by-2 is: filter at the full rate, then throw
-- away every second output. Half of everything the filter computed is
-- discarded the instant it is produced. Nine multiplies per input
-- sample, eighteen per output sample that survives.
--
-- THE FIX
-- -------
-- Split the coefficients by index parity into two POLYPHASE branches:
--
--   E = h[0], h[2], h[4], h[6], h[8]   fed by even-numbered inputs
--   O = h[1], h[3], h[5], h[7]         fed by odd-numbered inputs
--
--   y[m] = (E applied to the even stream) + (O applied to the odd stream)
--
-- Each branch sees one sample every TWO clocks, so each runs at half
-- the rate, and between them they perform every multiply the full-rate
-- filter would have -- but only the ones whose result is kept.
--
-- Work through why that is the same arithmetic before you build it:
--   y[m] = sum_k h[k]*x[2m-k]
-- and splitting k into even and odd gives exactly the two sums above.
-- That identity is the whole module.
--
-- THE COEFFICIENTS ARE MODULE 19'S
-- --------------------------------
-- The 9-tap lowpass you designed there, and it is not a coincidence
-- that it fits: its cutoff is fs/4, which is exactly the anti-alias
-- filter a decimate-by-2 needs. Look at what the split produces:
--
--   E = 0, 0, 16298, 0, 0        <- one non-zero tap
--   O = -743, 8978, 8978, -743
--
-- Every even tap is zero except the centre. That makes it a HALF-BAND
-- filter, and the even branch collapses to a delay and a single scale.
-- Five multiplies per output at half rate, against eighteen. A factor
-- of seven, from noticing something about the arithmetic rather than
-- from any cleverness in the hardware.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity decim2_poly is
    generic (
        W : integer := 16
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        x_in    : in  std_logic_vector(W-1 downto 0);   -- one per clock, full rate
        y_out   : out std_logic_vector(W-1 downto 0);
        y_valid : out std_logic                          -- one per two clocks
    );
end entity decim2_poly;

architecture rtl of decim2_poly is
    type e_t is array (0 to 4) of integer;
    type o_t is array (0 to 3) of integer;
    constant E : e_t := (0, 0, 16298, 0, 0);
    constant O : o_t := (-743, 8978, 8978, -743);

    type de_t is array (0 to 4) of signed(W-1 downto 0);
    type do_t is array (0 to 3) of signed(W-1 downto 0);
    signal de : de_t := (others => (others => '0'));
    signal do : do_t := (others => (others => '0'));

    -- '0' = the next sample belongs to the even branch.
    signal phase : std_logic := '0';
begin

    process (clk)
        variable acc : signed(W+17 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                de      <= (others => (others => '0'));
                do      <= (others => (others => '0'));
                phase   <= '0';
                y_out   <= (others => '0');
                y_valid <= '0';
            else
                -- -------------------------------------------------------
                -- TODO 1: the demultiplex.
                --   Even-numbered input samples shift into `de`, odd ones
                --   into `do`, and `phase` alternates every clock.
                --
                --   Getting this backwards swaps the two branches. The
                --   output is still smooth, still roughly the right size,
                --   and is a different filter -- so it will not look
                --   broken, it will look like a filter you did not design.
                -- -------------------------------------------------------
                phase <= not phase;

                -- TODO: shift x_in into the right delay line


                -- -------------------------------------------------------
                -- TODO 2: the two branches, summed.
                --   acc := sum of E(j)*de(j) over 0..4
                --        + sum of O(j)*do(j) over 0..3
                --
                --   Compute this only when a result is due -- which is
                --   every second clock, on the same phase each time.
                -- -------------------------------------------------------
                acc := (others => '0');

                -- -------------------------------------------------------
                -- TODO 3: round, rescale, and raise y_valid for exactly
                --   one clock in two.
                --   Same rounding as Modules 18 and 19: add 2**14, shift
                --   right 15, take the bottom W bits.
                -- -------------------------------------------------------
                y_valid <= '0';

            end if;
        end if;
    end process;

end architecture rtl;
