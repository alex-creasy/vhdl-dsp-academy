-- ============================================================
-- COURSEWORK: UART Loopback - Connect the Transmitter to the Receiver
-- Module 16 - UART Communication
--
-- Wire Example 1 (uart_tx) directly into Example 2 (uart_rx): the tx
-- output IS the rx input, a genuine single-wire serial loopback. This is
-- exactly how you'd bench-test a real UART core before it ever touches
-- actual hardware -- if a byte sent in doesn't come back out correctly,
-- nothing downstream will work either.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~25 minutes.
-- ============================================================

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

    -- TODO: declare one internal signal, `serial_line` (std_logic), for the
    -- wire connecting the transmitter's tx output to the receiver's rx input.

begin

    -- TODO: instantiate uart_tx (generic map CLKS_PER_BIT => CLKS_PER_BIT),
    -- with tx => serial_line, and clk/reset/tx_start/tx_data connected to
    -- this entity's own ports of the same name. tx_busy can be left
    -- unconnected (open).

    -- TODO: instantiate uart_rx (generic map CLKS_PER_BIT => CLKS_PER_BIT),
    -- with rx => serial_line, and clk/reset connected the same way, and
    -- rx_data/rx_valid driving this entity's own output ports.

end architecture rtl;
