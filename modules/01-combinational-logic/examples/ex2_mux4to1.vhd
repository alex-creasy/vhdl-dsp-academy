library ieee;
use ieee.std_logic_1164.all;

entity mux4to1 is
    port (
        sel : in  std_logic_vector(1 downto 0);
        d0, d1, d2, d3 : in  std_logic;
        y   : out std_logic
    );
end entity mux4to1;

architecture behavioural of mux4to1 is
begin
    process (sel, d0, d1, d2, d3)
    begin
        case sel is
            when "00"   => y <= d0;
            when "01"   => y <= d1;
            when "10"   => y <= d2;
            when others => y <= d3;
        end case;
    end process;
end architecture behavioural;
