library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Maps 2 input bits to one of the 4 points of a QPSK constellation,
-- expressed as In-phase (I) and Quadrature (Q) amplitude values. This is
-- the standard Gray-coded mapping (adjacent constellation points differ
-- by only 1 bit, minimizing bit errors when a receiver mistakes one
-- phase for its nearest neighbour):
--
--   bits_in   I      Q
--   "00"    +100   +100
--   "01"    -100   +100
--   "11"    -100   -100
--   "10"    +100   -100
--
-- QPSK is "constant envelope" by design - every symbol has the same
-- amplitude (100 here), only the phase (which quadrant I/Q lands in)
-- differs. There is no "zero" or "idle" symbol; every 2-bit input maps
-- to a genuine, full-amplitude point.

entity qpsk_symbol_mapper is
    port (
        bits_in : in  std_logic_vector(1 downto 0);
        i_out   : out std_logic_vector(7 downto 0);
        q_out   : out std_logic_vector(7 downto 0)
    );
end entity qpsk_symbol_mapper;

architecture rtl of qpsk_symbol_mapper is
begin
    i_out <= std_logic_vector(to_signed(100, 8))  when bits_in = "00" else
             std_logic_vector(to_signed(-100, 8)) when bits_in = "01" else
             std_logic_vector(to_signed(-100, 8)) when bits_in = "11" else
             std_logic_vector(to_signed(100, 8));   -- bits_in = "10"

    q_out <= std_logic_vector(to_signed(100, 8))  when bits_in = "00" else
             std_logic_vector(to_signed(100, 8))  when bits_in = "01" else
             std_logic_vector(to_signed(-100, 8)) when bits_in = "11" else
             std_logic_vector(to_signed(-100, 8));  -- bits_in = "10"
end architecture rtl;
