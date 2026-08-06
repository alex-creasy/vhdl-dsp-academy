library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity counter4bit is
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;  -- synchronous, active-high
        enable : in  std_logic;
        count  : out std_logic_vector(3 downto 0)
    );
end entity counter4bit;

architecture rtl of counter4bit is
    signal count_i : unsigned(3 downto 0);
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                count_i <= (others => '0');
            elsif enable = '1' then
                count_i <= count_i + 1;  -- wraps 15 -> 0 automatically (unsigned overflow)
            end if;
        end if;
    end process;

    count <= std_logic_vector(count_i);
end architecture rtl;
