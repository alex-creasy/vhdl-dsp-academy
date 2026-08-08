-- ============================================================
-- COURSEWORK - apply a window to a stream
--
-- A window is a multiply. That is genuinely all it is in hardware: one
-- coefficient per sample, read from a small ROM, multiplied in, and the
-- result rounded back to the input width.
--
-- The interesting part is not the arithmetic. It is that this tiny block
-- decides whether the FFT downstream answers the question you asked.
-- Without it, a tone that does not complete a whole number of cycles in
-- the window smears across the whole spectrum -- and the transform is
-- arithmetically perfect the entire time.
--
-- THE COEFFICIENTS
-- ----------------
-- A 16-point Hann window in Q1.15, given below. Symmetric, zero at both
-- ends, peak in the middle. Nothing to derive; the derivation is in the
-- theory tab and the point of this exercise is the plumbing.
--
-- ROUNDING
-- --------
-- The product of a Q1.15 coefficient and a W-bit sample is W+15 bits of
-- which you want the top W. Truncating loses half an LSB downward on
-- every sample (Module 5, section 5.13) -- and every sample of the
-- window is positive, so that bias does NOT cancel. Add half an LSB
-- before shifting:
--
--     y = (x * w + 2**14) / 2**15
--
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity window_mult is
    generic (
        W : integer := 16;      -- data width
        N : integer := 16       -- window length
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        en    : in  std_logic;

        x_in  : in  std_logic_vector(W-1 downto 0);
        y_out : out std_logic_vector(W-1 downto 0);
        valid : out std_logic;

        -- Exposed so the testbench can see where in the window we are.
        idx   : out std_logic_vector(3 downto 0)
    );
end entity window_mult;

architecture rtl of window_mult is
    -- 16-point Hann, Q1.15. w[n] = 0.5 - 0.5*cos(2*pi*n/(N-1)).
    type coeff_t is array (0 to 15) of integer;
    constant HANN : coeff_t := (
            0,  1416,  5421, 11321, 18096, 24575, 29638, 32409,
        32409, 29638, 24575, 18096, 11321,  5421,  1416,     0);

    signal cnt : unsigned(3 downto 0) := (others => '0');
    signal prod : signed(W+15 downto 0);
begin

    idx <= std_logic_vector(cnt);

    -- ---------------------------------------------------------------
    -- TODO 1: the window position counter.
    --   reset -> 0. en='1' -> advance, wrapping at N. en='0' -> hold.
    --
    --   It wraps because a real system windows one block after another
    --   forever. Getting the wrap wrong by one sample makes the window
    --   asymmetric, which puts a small DC step at every block boundary
    --   -- and a step is broadband, so it lands in every bin at once.
    -- ---------------------------------------------------------------
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                cnt <= (others => '0');
            else
                null;  -- TODO
            end if;
        end if;
    end process;

    -- ---------------------------------------------------------------
    -- TODO 2: the multiply.
    --   signed(x_in) times the coefficient at the CURRENT count.
    --   to_signed(HANN(...), 16) gives you the coefficient as a signed
    --   value; numeric_std's multiply produces the full W+16 bits.
    -- ---------------------------------------------------------------
    prod <= (others => '0');

    -- ---------------------------------------------------------------
    -- TODO 3: round, shift, register.
    --   Add 2**14, shift right 15 (a slice, not a division), take the
    --   bottom W bits, and register both that and `valid`.
    --   valid follows en by one cycle -- it marks a real output, and
    --   holding it high while en is low would let a stalled stream be
    --   counted as data.
    -- ---------------------------------------------------------------
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_out <= (others => '0');
                valid <= '0';
            else
                null;  -- TODO
            end if;
        end if;
    end process;

end architecture rtl;
