-- ============================================================
-- COURSEWORK: Connect an SPI Master to an SPI Slave
-- Module 18 - SPI Communication
--
-- Wire Example 1 (spi_master) directly to Example 2 (spi_slave_loopback):
-- sclk, mosi, and cs_n flow master-to-slave; miso flows the OTHER way,
-- slave-to-master - the only signal that goes "against" the master's own
-- direction, same shape of rule as Module 12's AXI-Stream TREADY.
--
-- Because SPI is genuinely full-duplex, this single connected transfer
-- moves data BOTH ways at once: the master's tx_data ends up in the
-- slave's received_data, and the slave's preload_data ends up in the
-- master's rx_data - in the very same 8 clocks.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~25 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity spi_loopback_coursework is
    port (
        clk            : in  std_logic;
        reset          : in  std_logic;
        start          : in  std_logic;
        tx_data        : in  std_logic_vector(7 downto 0);   -- master sends this
        preload_data   : in  std_logic_vector(7 downto 0);   -- slave sends this back
        master_rx_data : out std_logic_vector(7 downto 0);   -- should end up = preload_data
        slave_rx_data  : out std_logic_vector(7 downto 0);   -- should end up = tx_data
        busy           : out std_logic
    );
end entity spi_loopback_coursework;

architecture rtl of spi_loopback_coursework is
    component spi_master is
        generic (HALF_PERIOD : integer := 2);
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            start    : in  std_logic;
            tx_data  : in  std_logic_vector(7 downto 0);
            rx_data  : out std_logic_vector(7 downto 0);
            busy     : out std_logic;
            sclk     : out std_logic;
            mosi     : out std_logic;
            miso     : in  std_logic;
            cs_n     : out std_logic
        );
    end component;

    component spi_slave_loopback is
        port (
            cs_n          : in  std_logic;
            sclk          : in  std_logic;
            mosi          : in  std_logic;
            miso          : out std_logic;
            preload_data  : in  std_logic_vector(7 downto 0);
            received_data : out std_logic_vector(7 downto 0)
        );
    end component;

    -- TODO: declare four internal signals for the connection: sclk_w,
    -- mosi_w, miso_w, cs_w (all std_logic).

begin

    -- TODO: instantiate spi_master (generic map HALF_PERIOD => 2), with
    -- clk/reset/start/tx_data connected to this entity's own ports,
    -- rx_data => master_rx_data, busy => busy, and sclk/mosi/cs_n driving
    -- your internal sclk_w/mosi_w/cs_w signals, miso <= miso_w.

    -- TODO: instantiate spi_slave_loopback, with cs_n/sclk/mosi driven FROM
    -- the SAME sclk_w/mosi_w/cs_w signals, miso => miso_w (the "flows
    -- backward" connection), preload_data connected to this entity's own
    -- port, and received_data => slave_rx_data.

end architecture rtl;
