library ieee;
use ieee.std_logic_1164.all;

-- A DEBOUNCE FILTER: a mechanical switch or button doesn't transition
-- cleanly — it "bounces," toggling rapidly for a few milliseconds before
-- settling. Feed that straight into an edge-triggered design and you get
-- several spurious transitions for one physical press.
--
-- THE FIX: only accept a new value once the input has been observed
-- STABLE for DEBOUNCE_CYCLES consecutive clock cycles. Any change resets
-- the stability counter back to zero — so a bounce simply keeps restarting
-- the count instead of ever reaching it, and only a value that's genuinely
-- stopped moving gets through to clean_out.
--
-- This module's small DEBOUNCE_CYCLES generic (4, by default) keeps a
-- teaching testbench's bounce sequence short enough to trace by hand; a
-- real design reading a real mechanical switch would set this to however
-- many clock cycles correspond to a few milliseconds at its actual clock
-- frequency.

entity debounce_filter is
    generic (
        DEBOUNCE_CYCLES : integer := 4
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        noisy_in  : in  std_logic;
        clean_out : out std_logic
    );
end entity debounce_filter;

architecture rtl of debounce_filter is
    signal last_sample : std_logic := '0';
    signal counter     : integer range 0 to DEBOUNCE_CYCLES - 1 := 0;
    signal clean_reg    : std_logic := '0';
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                last_sample <= '0';
                counter     <= 0;
                clean_reg   <= '0';
            else
                if noisy_in /= last_sample then
                    counter <= 0;                  -- changed — restart the stability count
                elsif counter < DEBOUNCE_CYCLES - 1 then
                    counter <= counter + 1;         -- still stable, keep counting
                else
                    clean_reg <= noisy_in;           -- stable for long enough — accept it
                end if;
                last_sample <= noisy_in;
            end if;
        end if;
    end process;

    clean_out <= clean_reg;
end architecture rtl;
