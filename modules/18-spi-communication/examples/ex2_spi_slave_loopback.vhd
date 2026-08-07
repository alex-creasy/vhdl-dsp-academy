library ieee;
use ieee.std_logic_1164.all;

-- A minimal SPI SLAVE (Mode 0): clocked entirely by the MASTER's sclk, not
-- this design's own system clock — a real SPI slave has no clock of its
-- own, it's driven by whatever the master supplies. Preloads a byte to
-- shift out on miso while shifting whatever arrives on mosi INTO the same
-- register — after 8 clocks the register holds exactly the 8 bits that
-- came in on mosi, having shifted the entire preloaded byte out via miso
-- in the process. This is what makes an SPI transfer full-duplex: both
-- bytes move in the same 8 clocks, in opposite directions, through what is
-- structurally the same shift register on each side.

entity spi_slave_loopback is
    port (
        cs_n          : in  std_logic;                    -- active low: selected when '0'
        sclk          : in  std_logic;
        mosi          : in  std_logic;
        miso          : out std_logic;
        preload_data  : in  std_logic_vector(7 downto 0);  -- byte to shift out when next selected
        received_data : out std_logic_vector(7 downto 0)   -- shift register's current contents
    );
end entity spi_slave_loopback;

architecture rtl of spi_slave_loopback is
    signal shift_reg : std_logic_vector(7 downto 0) := (others => '0');
begin
    process (sclk, cs_n)
    begin
        if cs_n = '1' then
            shift_reg <= preload_data;              -- reload while deselected, ready for next transfer
        elsif rising_edge(sclk) then
            shift_reg <= shift_reg(6 downto 0) & mosi;  -- Mode 0: sample mosi on the rising edge
        end if;
    end process;

    miso          <= shift_reg(7);
    received_data <= shift_reg;
end architecture rtl;
