library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK - generate the enable.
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
                -- TODO:
                -- 1) tick must default to '0' every cycle. It is a
                --    one-clock strobe, not a level -- leave it high and
                --    the counter downstream advances every clock, which
                --    is the bug this whole module exists to avoid.
                tick <= '0';
                if cnt = DIV-1 then
                  tick <= '1';
                  cnt <= 0;
                else 
                  cnt <= cnt + 1;
                end if;
                  
                -- 2) count 0, 1, ... DIV-1 and wrap.
                --
                -- 3) raise tick for the single cycle that completes each
                --    group of DIV. Think about WHICH cycle: there are
                --    DIV of them and only one right answer, and the two
                --    obvious choices differ in whether the first tick
                --    arrives after DIV clocks or after DIV-1.
                --
                -- The testbench checks both the SPACING of the ticks and
                -- the total count over a long run, so an off-by-one will
                -- show up as a rate that is very slightly wrong -- which
                -- is exactly how it shows up in real hardware.

            end if;
        end if;
    end process;
end architecture rtl;