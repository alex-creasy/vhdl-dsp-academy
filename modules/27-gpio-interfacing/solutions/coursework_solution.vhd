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
    signal prev_clean   : std_logic := '0';
    signal led_reg      : std_logic := '0';
begin

    debounce_inst: debounce_filter
        generic map (DEBOUNCE_CYCLES => 4)
        port map (clk => clk, reset => reset, noisy_in => noisy_button, clean_out => clean_button);

    edge_toggle: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                prev_clean <= '0';
                led_reg    <= '0';
            else
                if clean_button = '1' and prev_clean = '0' then
                    led_reg <= not led_reg;
                end if;
                prev_clean <= clean_button;
            end if;
        end if;
    end process edge_toggle;

    led_out <= led_reg;
end architecture rtl;
