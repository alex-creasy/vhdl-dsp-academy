-- ============================================================
-- BONUS / STRETCH REFERENCE - supporting package for the generalized
-- NUM_TAPS resource-shared filter (see fsm_shared_mac_filter_generic.vhd
-- in this same folder for the full explanation and important caveats).
--
-- Element widths are fixed at this course's usual DATA_WIDTH=8 /
-- COEFF_WIDTH=3 convention (matching Module 32's base coursework) -
-- only the TAP COUNT is generic here. Making the element width itself
-- generic too would need VHDL-2008's unconstrained-array-of-unconstrained-
-- array generics, a further stretch beyond even this.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

package generic_filter_pkg is
    subtype tap_data_t  is signed(7 downto 0);  -- DATA_WIDTH  = 8
    subtype tap_coeff_t is signed(2 downto 0);  -- COEFF_WIDTH = 3

    type tap_data_array_t  is array (natural range <>) of tap_data_t;
    type tap_coeff_array_t is array (natural range <>) of tap_coeff_t;
end package generic_filter_pkg;
