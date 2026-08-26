library ieee;
use ieee.std_logic_1164.all;

-- An SPI MASTER, Mode 0 (CPOL=0: clock idles LOW; CPHA=0: data is sampled
-- on the clock's LEADING/rising edge). Full-duplex: on every bit period,
-- a bit shifts OUT on mosi at the same time a bit shifts IN from miso -
-- unlike UART (Module 26), there's no separate "who's turn is it," both
-- directions happen simultaneously, every single clock.
--
-- Sent and received bits are both MSB-first here - the opposite
-- convention from UART's LSB-first, worth remembering precisely.
--
-- HALF_PERIOD sets the SCLK rate directly (SCLK period = 2*HALF_PERIOD
-- system clocks) - this module's examples use a small value (2, by
-- default) for the same reason Module 26's CLKS_PER_BIT was kept small:
-- a full 8-bit transfer stays a few dozen clock edges, easy to trace.

entity spi_master is
    generic (
        HALF_PERIOD : integer := 2
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        start    : in  std_logic;                      -- pulse high 1 cycle to begin a transfer
        tx_data  : in  std_logic_vector(7 downto 0);
        rx_data  : out std_logic_vector(7 downto 0);
        busy     : out std_logic;
        sclk     : out std_logic;                      -- idles LOW (CPOL=0)
        mosi     : out std_logic;
        miso     : in  std_logic;
        cs_n     : out std_logic                       -- active low, asserted for the whole transfer
    );
end entity spi_master;

architecture rtl of spi_master is
    type state_t is (IDLE, LOW_HALF, HIGH_HALF, DONE_ST);
    signal state       : state_t := IDLE;
    signal phase_count : integer range 0 to HALF_PERIOD - 1 := 0;
    signal bit_count   : integer range 0 to 7 := 0;
    signal shift_reg   : std_logic_vector(7 downto 0) := (others => '0');
    signal sclk_reg    : std_logic := '0';
    signal mosi_reg    : std_logic := '0';
    signal cs_reg      : std_logic := '1';
    signal busy_reg    : std_logic := '0';
    signal rx_reg      : std_logic_vector(7 downto 0) := (others => '0');
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state       <= IDLE;
                sclk_reg    <= '0';
                cs_reg      <= '1';
                busy_reg    <= '0';
                phase_count <= 0;
                bit_count   <= 0;
            else
                case state is
                    when IDLE =>
                        sclk_reg <= '0';
                        cs_reg   <= '1';
                        busy_reg <= '0';
                        if start = '1' then
                            shift_reg <= tx_data;
                            mosi_reg  <= tx_data(7);      -- present the MSB immediately
                            cs_reg    <= '0';
                            busy_reg  <= '1';
                            phase_count <= 0;
                            bit_count   <= 0;
                            state       <= LOW_HALF;
                        end if;

                    when LOW_HALF =>
                        sclk_reg <= '0';
                        if phase_count = HALF_PERIOD - 1 then
                            phase_count <= 0;
                            state       <= HIGH_HALF;
                        else
                            phase_count <= phase_count + 1;
                        end if;

                    when HIGH_HALF =>
                        sclk_reg <= '1';
                        if phase_count = 0 then
                            -- sample miso right as we enter the high half - CPHA=0's
                            -- "sample on the leading edge" rule
                            shift_reg <= shift_reg(6 downto 0) & miso;
                        end if;
                        if phase_count = HALF_PERIOD - 1 then
                            phase_count <= 0;
                            if bit_count = 7 then
                                rx_reg <= shift_reg;
                                state  <= DONE_ST;
                            else
                                bit_count <= bit_count + 1;
                                mosi_reg  <= shift_reg(7);  -- present next bit for the coming low half
                                state     <= LOW_HALF;
                            end if;
                        else
                            phase_count <= phase_count + 1;
                        end if;

                    when DONE_ST =>
                        cs_reg   <= '1';
                        busy_reg <= '0';
                        state    <= IDLE;
                end case;
            end if;
        end if;
    end process;

    sclk    <= sclk_reg;
    mosi    <= mosi_reg;
    cs_n    <= cs_reg;
    busy    <= busy_reg;
    rx_data <= rx_reg;
end architecture rtl;
