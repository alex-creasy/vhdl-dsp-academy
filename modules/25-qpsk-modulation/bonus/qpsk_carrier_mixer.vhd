-- ============================================================
-- BONUS / STRETCH - the QPSK carrier-mixing stage Module 25's theory
-- (section 25.4) explicitly left unbuilt: tx[n] = I[n]*cos(...) - Q[n]*sin(...)
--
-- Module 25 built the complete baseband I/Q stage (mapper + pulse
-- shaping) and stopped there, explaining that mixing pulse-shaped I/Q
-- against DDS-generated carrier samples across many cycles crosses into
-- harder-to-verify territory. This module takes JUST the mixing
-- equation itself in isolation - given I, Q, cos, sin samples from
-- wherever they come from (Module 25's FIR outputs and Module 24's DDS,
-- in a real chain), compute the combination. That's a small, genuinely
-- hand-verifiable piece, structurally identical to Module 10's MAC
-- (two multiplies, one subtract) with the valid signal pipelined
-- alongside the data exactly as Module 10/9/12 already established.
--
-- Bit growth: each product (I*cos or Q*sin) is 2*DATA_WIDTH bits; the
-- final subtract needs one more bit of headroom, giving
-- OUT_WIDTH = 2*DATA_WIDTH + 1 (Module 9's "+1 bit per operation" rule,
-- reapplied here).
--
-- IMPORTANT - READ BEFORE TRUSTING THIS: this file has NOT been run
-- through Vivado/xsim (written in an environment without Vivado
-- available). The expected testbench values were independently checked
-- with plain Python (I*cos - Q*sin); the VHDL itself hasn't been
-- compiled or simulated. Please run qpsk_carrier_mixer_tb.vhd yourself
-- before relying on this the way you would this course's other,
-- hand-verified modules.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity qpsk_carrier_mixer is
    generic (
        DATA_WIDTH : integer := 8;
        OUT_WIDTH  : integer := 17   -- 2*DATA_WIDTH + 1
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        valid_in : in  std_logic;                                   -- pipelined alongside the data (Module 10/9/12's convention)
        I_in, Q_in     : in  std_logic_vector(DATA_WIDTH-1 downto 0);  -- pulse-shaped baseband samples (Module 25)
        cos_in, sin_in : in  std_logic_vector(DATA_WIDTH-1 downto 0);  -- carrier samples (Module 24's DDS, or Module 14's CORDIC)
        tx_out    : out std_logic_vector(OUT_WIDTH-1 downto 0);        -- tx[n] = I*cos - Q*sin
        valid_out : out std_logic
    );
end entity qpsk_carrier_mixer;

architecture rtl of qpsk_carrier_mixer is
    signal i_s, q_s, cos_s, sin_s : signed(DATA_WIDTH-1 downto 0);

    -- stage 1: the two multiplies (Module 10's MAC shape, first half)
    signal prod_i_cos, prod_q_sin : signed(2*DATA_WIDTH-1 downto 0);
    signal valid_stage1 : std_logic;

    -- stage 2: the subtract, registered into tx_out
    signal tx_c : signed(OUT_WIDTH-1 downto 0);
begin
    i_s   <= signed(I_in);
    q_s   <= signed(Q_in);
    cos_s <= signed(cos_in);
    sin_s <= signed(sin_in);

    stage1: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                prod_i_cos   <= (others => '0');
                prod_q_sin   <= (others => '0');
                valid_stage1 <= '0';
            else
                prod_i_cos   <= i_s * cos_s;
                prod_q_sin   <= q_s * sin_s;
                valid_stage1 <= valid_in;   -- travels WITH the data, exactly Module 10's lesson
            end if;
        end if;
    end process stage1;

    tx_c <= resize(prod_i_cos, OUT_WIDTH) - resize(prod_q_sin, OUT_WIDTH);

    stage2: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                tx_out    <= (others => '0');
                valid_out <= '0';
            else
                tx_out    <= std_logic_vector(tx_c);
                valid_out <= valid_stage1;  -- unconditional propagation, Module 10's coursework convention
            end if;
        end if;
    end process stage2;
end architecture rtl;
