-- ============================================================
-- COURSEWORK: Debounced Button Toggles an LED
-- Module 17 - GPIO Interfacing
--
-- A very small, very real embedded pattern: read a noisy mechanical
-- button through Example 2's debounce_filter (already instantiated for
-- you below), then implement EDGE DETECTION on the clean signal - toggle
-- an output register on every clean 0->1 transition, ignoring the level
-- itself. This is exactly how a real "press to toggle" button (a power
-- switch, a mode button) is built: the debounced LEVEL isn't what you
-- want to react to, the debounced EDGE is.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~25 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity button_toggle_coursework is
    port (
        clk          : in  std_logic;
        reset        : in  std_logic;
        noisy_button : in  std_logic;
        led_out      : out std_logic
    );
end entity button_toggle_coursework;

architecture rtl of button_toggle_coursework is
    component debounce_filter is
        generic (
            DEBOUNCE_CYCLES : integer := 4
        );
        port (
            clk       : in  std_logic;
            reset     : in  std_logic;
            noisy_in  : in  std_logic;
            clean_out : out std_logic
        );
    end component;

    signal clean_button : std_logic;

    -- TODO: declare a `prev_clean` signal (std_logic) to remember last
    -- cycle's clean_button value, and an `led_reg` signal (std_logic,
    -- default '0') to hold the LED state.
begin

    debounce_inst: debounce_filter
        generic map (DEBOUNCE_CYCLES => 4)
        port map (clk => clk, reset => reset, noisy_in => noisy_button, clean_out => clean_button);

    -- TODO: write a clocked process that, on every rising edge of clk:
    --   - on reset='1': clears prev_clean and led_reg to '0'
    --   - otherwise:
    --       - if clean_button='1' AND prev_clean='0' (a clean RISING EDGE):
    --           toggle led_reg (led_reg <= not led_reg)
    --       - always update prev_clean <= clean_button, so next cycle's
    --         edge check has something to compare against

    -- TODO: led_out <= led_reg

end architecture rtl;
