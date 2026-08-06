-- ============================================================
-- REFERENCE SOLUTION — QPSK Baseband I/Q Generator
-- Try the exercise yourself first (coursework_skeleton.vhd).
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

    mapper: qpsk_symbol_mapper
        port map (bits_in => bits_in, i_out => i_raw, q_out => q_raw);

    fir_i: fir_generic
        generic map (NUM_TAPS => 3, DATA_WIDTH => 8, COEFF_WIDTH => 3)
        port map (clk => clk, x_in => i_raw, y_out => i_shaped);

    fir_q: fir_generic
        generic map (NUM_TAPS => 3, DATA_WIDTH => 8, COEFF_WIDTH => 3)
        port map (clk => clk, x_in => q_raw, y_out => q_shaped);

end architecture rtl;
