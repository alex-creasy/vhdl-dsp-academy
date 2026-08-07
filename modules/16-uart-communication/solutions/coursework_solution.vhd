library ieee;
use ieee.std_logic_1164.all;

entity uart_loopback_coursework is
    generic (
        CLKS_PER_BIT : integer := 4
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        tx_start  : in  std_logic;
        tx_data   : in  std_logic_vector(7 downto 0);
        rx_data   : out std_logic_vector(7 downto 0);
        rx_valid  : out std_logic
    );
end entity uart_loopback_coursework;

architecture rtl of uart_loopback_coursework is
    component uart_tx is
        generic (
            CLKS_PER_BIT : integer := 4
        );
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            tx_start : in  std_logic;
            tx_data  : in  std_logic_vector(7 downto 0);
            tx       : out std_logic;
            tx_busy  : out std_logic
        );
    end component;

    component uart_rx is
        generic (
            CLKS_PER_BIT : integer := 4
        );
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            rx       : in  std_logic;
            rx_data  : out std_logic_vector(7 downto 0);
            rx_valid : out std_logic
        );
    end component;

    signal serial_line : std_logic;
begin

    tx_inst: uart_tx
        generic map (CLKS_PER_BIT => CLKS_PER_BIT)
        port map (
            clk      => clk,
            reset    => reset,
            tx_start => tx_start,
            tx_data  => tx_data,
            tx       => serial_line,
            tx_busy  => open
        );

    rx_inst: uart_rx
        generic map (CLKS_PER_BIT => CLKS_PER_BIT)
        port map (
            clk      => clk,
            reset    => reset,
            rx       => serial_line,
            rx_data  => rx_data,
            rx_valid => rx_valid
        );

end architecture rtl;
