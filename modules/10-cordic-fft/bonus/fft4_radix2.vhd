-- ============================================================
-- BONUS / STRETCH — small, hand-verifiable 4-point radix-2 FFT
--
-- Module 10's theory deliberately stopped at the concept level for FFT
-- (a genuinely correct, general FFT core is real production-scale work).
-- This is the honest middle ground: a FIXED, tiny 4-point FFT, small
-- enough to trace and check by hand, using only the twiddle factors
-- W^0=1 and W^1=-j — both of which need NO real multiplier at all
-- (multiplying by -j is just a real/imaginary swap-and-negate), keeping
-- this consistent with the course's recurring "no multiplier where
-- possible" theme (Module 8's leaky integrator, Module 9's CIC, Module
-- 10's own CORDIC).
--
-- THE MATH (a real-valued 4-sample input, split by index parity):
--   E0 = x0 + x2         O0 = x1 + x3        (each a 2-point DFT)
--   E1 = x0 - x2         O1 = x1 - x3
--   X0 = E0 + O0   (real)         X2 = E0 - O0   (real)
--   X1 = E1 - j*O1  -> (re,im) = (E1, -O1)
--   X3 = E1 + j*O1  -> (re,im) = (E1,  O1)
-- This is exactly the direct 4-point DFT, algebraically simplified —
-- not an approximation. Verified independently in Python against
-- cmath's DFT definition (see fft4_radix2_tb.vhd's header comment for
-- the specific numbers).
--
-- Structure: a genuine 2-stage pipeline (Module 6's lesson, applied
-- here) — stage 1 registers E0/E1/O0/O1, stage 2 combines them into
-- the four output bins. Latency is 2 cycles from when x0..x3 are
-- presented with start='1'; done pulses high on the cycle the outputs
-- are valid.
--
-- IMPORTANT — READ BEFORE TRUSTING THIS: this file has NOT been run
-- through Vivado/xsim (written in an environment without Vivado
-- available). The underlying DFT arithmetic was independently verified
-- with Python; the VHDL itself has not been compiled or simulated.
-- Please run fft4_radix2_tb.vhd yourself before relying on this the way
-- you would this course's other, hand-verified modules.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fft4_radix2 is
    generic (
        DATA_WIDTH : integer := 8;
        OUT_WIDTH  : integer := 10   -- DATA_WIDTH + 2: one extra headroom bit per butterfly stage
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        start : in  std_logic;                                        -- pulse: x0..x3 valid this cycle
        x0, x1, x2, x3 : in  std_logic_vector(DATA_WIDTH-1 downto 0);  -- real-valued input samples x[0..3]

        X0_re : out std_logic_vector(OUT_WIDTH-1 downto 0);  -- bin 0 — always purely real for real input
        X1_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X1_im : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X2_re : out std_logic_vector(OUT_WIDTH-1 downto 0);  -- bin 2 — always purely real for real input
        X3_re : out std_logic_vector(OUT_WIDTH-1 downto 0);
        X3_im : out std_logic_vector(OUT_WIDTH-1 downto 0);
        done  : out std_logic                                 -- pulses high 2 cycles after start
    );
end entity fft4_radix2;

architecture rtl of fft4_radix2 is
    signal x0_s, x1_s, x2_s, x3_s : signed(DATA_WIDTH-1 downto 0);

    -- stage 1 registers: two 2-point DFTs, one extra bit of headroom for the single addition/subtraction
    signal e0_r, e1_r, o0_r, o1_r : signed(DATA_WIDTH downto 0);
    signal valid_s1 : std_logic;

    -- stage 2 combinational combine (registered into the output ports below)
    signal x0_c, x2_c, x1_re_c, x1_im_c, x3_re_c, x3_im_c : signed(OUT_WIDTH-1 downto 0);
begin
    x0_s <= signed(x0);
    x1_s <= signed(x1);
    x2_s <= signed(x2);
    x3_s <= signed(x3);

    -- ---- stage 1: split by index parity, one 2-point DFT per half ----
    stage1: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                e0_r <= (others => '0');
                e1_r <= (others => '0');
                o0_r <= (others => '0');
                o1_r <= (others => '0');
                valid_s1 <= '0';
            else
                e0_r <= resize(x0_s, DATA_WIDTH+1) + resize(x2_s, DATA_WIDTH+1);
                e1_r <= resize(x0_s, DATA_WIDTH+1) - resize(x2_s, DATA_WIDTH+1);
                o0_r <= resize(x1_s, DATA_WIDTH+1) + resize(x3_s, DATA_WIDTH+1);
                o1_r <= resize(x1_s, DATA_WIDTH+1) - resize(x3_s, DATA_WIDTH+1);
                valid_s1 <= start;
            end if;
        end if;
    end process stage1;

    -- ---- stage 2: combine with twiddles W^0=1 (plain add/sub) and W^1=-j (swap + negate) ----
    x0_c    <= resize(e0_r, OUT_WIDTH) + resize(o0_r, OUT_WIDTH);
    x2_c    <= resize(e0_r, OUT_WIDTH) - resize(o0_r, OUT_WIDTH);
    x1_re_c <= resize(e1_r, OUT_WIDTH);
    x1_im_c <= -resize(o1_r, OUT_WIDTH);
    x3_re_c <= resize(e1_r, OUT_WIDTH);
    x3_im_c <= resize(o1_r, OUT_WIDTH);

    stage2: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                X0_re <= (others => '0');
                X1_re <= (others => '0');
                X1_im <= (others => '0');
                X2_re <= (others => '0');
                X3_re <= (others => '0');
                X3_im <= (others => '0');
                done  <= '0';
            else
                X0_re <= std_logic_vector(x0_c);
                X1_re <= std_logic_vector(x1_re_c);
                X1_im <= std_logic_vector(x1_im_c);
                X2_re <= std_logic_vector(x2_c);
                X3_re <= std_logic_vector(x3_re_c);
                X3_im <= std_logic_vector(x3_im_c);
                done  <= valid_s1;
            end if;
        end if;
    end process stage2;
end architecture rtl;
