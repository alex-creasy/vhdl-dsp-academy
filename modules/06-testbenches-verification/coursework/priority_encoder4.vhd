-- ============================================================
-- Given, complete DUT for this module's coursework - you do NOT
-- edit this file. This module's exercise is about writing a good
-- TESTBENCH (coursework_tb_skeleton.vhd), not RTL design.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity priority_encoder4 is
    port (
        d     : in  std_logic_vector(3 downto 0);
        code  : out std_logic_vector(1 downto 0);  -- index of highest-priority active bit
        valid : out std_logic                       -- '1' if any bit of d is set
    );
end entity priority_encoder4;

architecture rtl of priority_encoder4 is
begin
    -- bit 3 has the highest priority
    code <= "11" when d(3) = '1' else
            "10" when d(2) = '1' else
            "01" when d(1) = '1' else
            "00";

    valid <= d(3) or d(2) or d(1) or d(0);
end architecture rtl;
