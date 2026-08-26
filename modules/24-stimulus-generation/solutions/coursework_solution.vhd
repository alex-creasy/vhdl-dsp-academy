-- ============================================================
-- REFERENCE SOLUTION - Noisy Sine Wave Generator
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity noisy_sine_gen is
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        phase_inc : in  std_logic_vector(7 downto 0);
        noisy_out : out std_logic_vector(8 downto 0)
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

    signal sine_w       : std_logic_vector(7 downto 0);
    signal lfsr_w       : std_logic_vector(3 downto 0);
    signal noise_signed : signed(4 downto 0);
begin

    dds: dds_sine_gen
        generic map (PHASE_WIDTH => 8)
        port map (clk => clk, reset => reset, phase_inc => phase_inc, sine_out => sine_w);

    noise_source: lfsr4
        port map (clk => clk, reset => reset, lfsr_out => lfsr_w);

    noise_signed <= signed(resize(unsigned(lfsr_w), 5)) - to_signed(8, 5);

    noisy_out <= std_logic_vector(resize(signed(sine_w), 9) + resize(noise_signed, 9));

end architecture rtl;
