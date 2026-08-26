-- ============================================================
-- COURSEWORK: QPSK Baseband I/Q Generator
-- Module 25 - Digital Modulation (QPSK)
--
-- Combines Example 1 (symbol mapper) with TWO instances of Module 11's
-- fir_generic - one per channel - into a complete baseband I/Q stage:
-- bits in, pulse-shaped I and Q streams out. This is a genuine sub-block
-- of a real QPSK transmitter; the remaining step (mixing I/Q with
-- sine/cosine carriers from Module 24's DDS to produce the final
-- transmitted waveform) is covered at the theory level in the app, but
-- not built here - see the module's theory tab for why.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity qpsk_baseband is
    port (
        clk      : in  std_logic;
        bits_in  : in  std_logic_vector(1 downto 0);
        i_shaped : out std_logic_vector(13 downto 0);
        q_shaped : out std_logic_vector(13 downto 0)
    );
end entity qpsk_baseband;

architecture rtl of qpsk_baseband is
    component qpsk_symbol_mapper is
        port (
            bits_in : in  std_logic_vector(1 downto 0);
            i_out   : out std_logic_vector(7 downto 0);
            q_out   : out std_logic_vector(7 downto 0)
        );
    end component;

    component fir_generic is
        generic (
            NUM_TAPS    : integer := 3;
            DATA_WIDTH  : integer := 8;
            COEFF_WIDTH : integer := 3
        );
        port (
            clk   : in  std_logic;
            x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
            y_out : out std_logic_vector(DATA_WIDTH+COEFF_WIDTH+NUM_TAPS-1 downto 0)
        );
    end component;

    signal i_raw, q_raw : std_logic_vector(7 downto 0);

begin

    -- TODO: instantiate qpsk_symbol_mapper, with bits_in connected to
    -- this entity's own bits_in, and i_out/q_out => i_raw/q_raw


    -- TODO: instantiate fir_generic TWICE, both with default generics
    -- (NUM_TAPS=>3, DATA_WIDTH=>8, COEFF_WIDTH=>3):
    --   one instance: x_in => i_raw,  y_out => i_shaped
    --   one instance: x_in => q_raw,  y_out => q_shaped
    -- (both driven by this entity's own clk)


end architecture rtl;
