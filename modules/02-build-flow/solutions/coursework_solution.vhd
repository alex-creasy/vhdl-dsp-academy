library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- REFERENCE SOLUTION - generate the enable.
--
-- The example showed a counter driven by an enable. This produces one:
-- a strobe that is high for exactly one clock in every DIV, from a
-- single fast clock and no divided clocks anywhere.
--
-- This is the block that turns "I need something to happen at 1 kHz on
-- a 100 MHz part" into an ordinary synchronous design. Every real FPGA
-- design has one, usually several, and getting the count boundaries
-- wrong by one is the most common way to be 0.001% off a required rate
-- and not notice for months.

entity tick_gen is
    generic (
        DIV : integer := 4          -- tick every DIV clocks
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        tick  : out std_logic       -- high for ONE clock in DIV
    );
end entity tick_gen;

architecture rtl of tick_gen is
    signal cnt : integer range 0 to DIV-1 := 0;
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                cnt  <= 0;
                tick <= '0';
            else
                tick <= '0';

                if cnt = DIV - 1 then
                    cnt  <= 0;
                    tick <= '1';
                else
                    cnt <= cnt + 1;
                end if;

            end if;
        end if;
    end process;
end architecture rtl;
