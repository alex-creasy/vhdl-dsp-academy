-- ============================================================
-- REFERENCE SOLUTION — Q1.7 Saturating Adder
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fixed_add_saturate is
    port (
        a, b : in  std_logic_vector(7 downto 0);
        sum  : out std_logic_vector(7 downto 0)
    );
end entity fixed_add_saturate;

architecture rtl of fixed_add_saturate is
    signal a_s, b_s  : signed(7 downto 0);
    signal sum_wide  : signed(8 downto 0);
begin
    a_s <= signed(a);
    b_s <= signed(b);
    sum_wide <= resize(a_s, 9) + resize(b_s, 9);

    process (sum_wide)
    begin
        if sum_wide > 127 then
            sum <= std_logic_vector(to_signed(127, 8));
        elsif sum_wide < -128 then
            sum <= std_logic_vector(to_signed(-128, 8));
        else
            sum <= std_logic_vector(sum_wide(7 downto 0));
        end if;
    end process;
end architecture rtl;
