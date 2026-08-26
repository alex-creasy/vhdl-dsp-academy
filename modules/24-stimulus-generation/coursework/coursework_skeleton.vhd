-- ============================================================
-- COURSEWORK: Noisy Sine Wave Generator
-- Module 24 - Stimulus Generation & Signal Sources
--
-- Combines Example 1 (clean sine wave via DDS) with Example 2
-- (pseudo-random noise via LFSR) into a single test signal generator -
-- exactly the kind of realistic stimulus you'd want to feed one of this
-- course's earlier filters (Module 11-9) to actually see it reject noise
-- while passing the underlying sine wave through.
--
-- The LFSR's 4-bit output (0-15) is converted to a small, roughly
-- zero-centered noise contribution by subtracting 8 (giving a range of
-- roughly -8 to +7) - added to the sine sample using Module 9's
-- bit-growth rule for addition (widen by 1 bit before adding).
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity noisy_sine_gen is
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        phase_inc : in  std_logic_vector(7 downto 0);
        noisy_out : out std_logic_vector(8 downto 0)  -- one extra bit: this is an addition
    );
end entity noisy_sine_gen;

architecture rtl of noisy_sine_gen is
    component dds_sine_gen is
        generic (
            PHASE_WIDTH : integer := 8
        );
        port (
            clk       : in  std_logic;
            reset     : in  std_logic;
            phase_inc : in  std_logic_vector(PHASE_WIDTH-1 downto 0);
            sine_out  : out std_logic_vector(7 downto 0)
        );
    end component;

    component lfsr4 is
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            lfsr_out : out std_logic_vector(3 downto 0)
        );
    end component;

    signal sine_w : std_logic_vector(7 downto 0);
    signal lfsr_w : std_logic_vector(3 downto 0);

begin

    -- TODO: instantiate dds_sine_gen (generic PHASE_WIDTH=>8), with its
    -- clk/reset/phase_inc connected to this entity's own ports, and
    -- sine_out => sine_w


    -- TODO: instantiate lfsr4, with its clk/reset connected to this
    -- entity's own ports, and lfsr_out => lfsr_w


    -- TODO: combine them -
    -- 1) convert lfsr_w to a small zero-centered signed noise value:
    --    noise_signed <= signed(resize(unsigned(lfsr_w), 5)) - to_signed(8, 5);
    -- 2) widen sine_w to signed and add:
    --    noisy_out <= std_logic_vector(resize(signed(sine_w), 9) + resize(noise_signed, 9));
    -- (declare a signal for noise_signed : signed(4 downto 0) above the
    -- begin, if you follow this exact approach)


end architecture rtl;
