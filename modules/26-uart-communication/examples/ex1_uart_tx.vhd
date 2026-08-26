library ieee;
use ieee.std_logic_1164.all;

-- A UART TRANSMITTER: turns one parallel byte into a serial frame on `tx`.
-- Frame shape (this is the whole of UART framing): 1 start bit (0), 8 data
-- bits LSB-first, 1 stop bit (1). The line idles high between frames.
--
-- CLKS_PER_BIT sets the baud rate: in a real design you'd compute this as
-- CLK_FREQ_HZ / BAUD_RATE (e.g. 100e6/115200 ~= 868). This module's examples
-- use a small generic value instead, so a full frame only takes a few dozen
-- clock edges to simulate and trace by hand - same "small numbers, same
-- structure" approach Module 13's CIC decimator used for its decimation factor.

entity uart_tx is
    generic (
        CLKS_PER_BIT : integer := 4
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        tx_start : in  std_logic;                     -- pulse high 1 cycle to send tx_data
        tx_data  : in  std_logic_vector(7 downto 0);
        tx       : out std_logic;                     -- serial line - idles '1'
        tx_busy  : out std_logic                       -- high for the whole frame
    );
end entity uart_tx;

architecture rtl of uart_tx is
    type state_t is (IDLE, START_BIT, DATA_BITS, STOP_BIT);
    signal state     : state_t := IDLE;
    signal clk_count : integer range 0 to CLKS_PER_BIT := 0;
    signal bit_index : integer range 0 to 7 := 0;
    signal shift_reg : std_logic_vector(7 downto 0) := (others => '0');
    signal tx_reg    : std_logic := '1';
    signal busy_reg  : std_logic := '0';
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state     <= IDLE;
                tx_reg    <= '1';
                busy_reg  <= '0';
                clk_count <= 0;
                bit_index <= 0;
            else
                case state is
                    when IDLE =>
                        tx_reg   <= '1';
                        busy_reg <= '0';
                        if tx_start = '1' then
                            shift_reg <= tx_data;
                            state     <= START_BIT;
                            clk_count <= 0;
                            busy_reg  <= '1';
                        end if;

                    when START_BIT =>
                        tx_reg <= '0';                -- start bit
                        if clk_count = CLKS_PER_BIT - 1 then
                            clk_count <= 0;
                            bit_index <= 0;
                            state     <= DATA_BITS;
                        else
                            clk_count <= clk_count + 1;
                        end if;

                    when DATA_BITS =>
                        tx_reg <= shift_reg(bit_index); -- LSB (bit 0) first
                        if clk_count = CLKS_PER_BIT - 1 then
                            clk_count <= 0;
                            if bit_index = 7 then
                                state <= STOP_BIT;
                            else
                                bit_index <= bit_index + 1;
                            end if;
                        else
                            clk_count <= clk_count + 1;
                        end if;

                    when STOP_BIT =>
                        tx_reg <= '1';                 -- stop bit
                        if clk_count = CLKS_PER_BIT - 1 then
                            clk_count <= 0;
                            busy_reg  <= '0';
                            state     <= IDLE;
                        else
                            clk_count <= clk_count + 1;
                        end if;
                end case;
            end if;
        end if;
    end process;

    tx      <= tx_reg;
    tx_busy <= busy_reg;
end architecture rtl;
