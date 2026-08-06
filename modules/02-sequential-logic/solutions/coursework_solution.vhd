-- ============================================================
-- REFERENCE SOLUTION — 4-bit Universal Shift Register
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity universal_shift_reg4 is
    port (
        clk         : in  std_logic;
        reset       : in  std_logic;
        mode        : in  std_logic_vector(1 downto 0);
        serial_in   : in  std_logic;
        parallel_in : in  std_logic_vector(3 downto 0);
        q           : out std_logic_vector(3 downto 0)
    );
end entity universal_shift_reg4;

architecture rtl of universal_shift_reg4 is
    signal q_i : std_logic_vector(3 downto 0);
begin

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                q_i <= "0000";
            else
                case mode is
                    when "00" =>
                        q_i <= q_i;  -- hold

                    when "01" =>
                        q_i <= serial_in & q_i(3 downto 1);  -- shift right

                    when "10" =>
                        q_i <= q_i(2 downto 0) & serial_in;  -- shift left

                    when others =>  -- "11"
                        q_i <= parallel_in;  -- parallel load
                end case;
            end if;
        end if;
    end process;

    q <= q_i;

end architecture rtl;
