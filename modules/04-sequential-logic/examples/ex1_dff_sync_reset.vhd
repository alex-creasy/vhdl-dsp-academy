library ieee;
use ieee.std_logic_1164.all;

entity dff_sync_reset is
    port (
        clk   : in  std_logic;
        reset : in  std_logic;  -- synchronous, active-high
        d     : in  std_logic;
        q     : out std_logic
    );
end entity dff_sync_reset;

architecture rtl of dff_sync_reset is
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                q <= '0';
            else
                q <= d;
            end if;
        end if;
    end process;
end architecture rtl;
