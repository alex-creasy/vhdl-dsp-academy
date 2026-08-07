library ieee;
use ieee.std_logic_1164.all;

entity spi_loopback_coursework is
    port (
        clk            : in  std_logic;
        reset          : in  std_logic;
        start          : in  std_logic;
        tx_data        : in  std_logic_vector(7 downto 0);
        preload_data   : in  std_logic_vector(7 downto 0);
        master_rx_data : out std_logic_vector(7 downto 0);
        slave_rx_data  : out std_logic_vector(7 downto 0);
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

    signal sclk_w, mosi_w, miso_w, cs_w : std_logic;
begin

    master_inst: spi_master
        generic map (HALF_PERIOD => 2)
        port map (
            clk => clk, reset => reset, start => start, tx_data => tx_data,
            rx_data => master_rx_data, busy => busy,
            sclk => sclk_w, mosi => mosi_w, miso => miso_w, cs_n => cs_w
        );

    slave_inst: spi_slave_loopback
        port map (
            cs_n => cs_w, sclk => sclk_w, mosi => mosi_w, miso => miso_w,
            preload_data => preload_data, received_data => slave_rx_data
        );

end architecture rtl;
