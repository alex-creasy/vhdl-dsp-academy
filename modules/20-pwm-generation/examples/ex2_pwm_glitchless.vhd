library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Example 1's duty is fixed at elaboration time (a generic). A duty you
-- can change WHILE running needs one more idea: if a new value lands
-- mid-period, applying it immediately can produce a "runt" pulse - part
-- of the old duty, part of the new, neither one correct. The fix is
-- DOUBLE-BUFFERING: latch new_duty into the register the counter actually
-- compares against ONLY at the counter's own wraparound, so a change
-- mid-period simply finishes out the current period unaffected, and only
-- takes effect starting the next one.

entity pwm_glitchless is
    generic (
        PERIOD : integer := 8
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        new_duty : in  std_logic_vector(3 downto 0);   -- 0 <= new_duty <= PERIOD
        pwm_out  : out std_logic
    );
end entity pwm_glitchless;

architecture rtl of pwm_glitchless is
    signal counter  : integer range 0 to PERIOD - 1 := 0;
    signal duty_reg : integer range 0 to PERIOD := 2;      -- default startup duty
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                counter  <= 0;
                duty_reg <= 2;
            elsif counter = PERIOD - 1 then
                counter  <= 0;
                duty_reg <= to_integer(unsigned(new_duty));  -- latched exactly at wraparound
            else
                counter <= counter + 1;
                -- duty_reg intentionally NOT touched here - it holds steady
                -- for the rest of the current period no matter what new_duty does
            end if;
        end if;
    end process;

    pwm_out <= '1' when counter < duty_reg else '0';
end architecture rtl;
