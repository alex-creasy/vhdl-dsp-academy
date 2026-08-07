library ieee;
use ieee.std_logic_1164.all;

-- A UART RECEIVER: recovers a parallel byte from a serial `rx` line.
-- The genuinely new idea versus the transmitter: the receiver has no clock
-- shared with whatever is sending it data, so it can't just sample on every
-- edge — it has to find the start bit itself, then sample every following
-- bit at its MIDPOINT, as far from both edges as possible. Sampling near an
-- edge risks catching the line mid-transition; sampling at the centre is
-- the most timing-tolerant point in the whole bit period.
--
-- Sequence: idle high -> falling edge starts the frame -> wait HALF a bit
-- period to reach the start bit's midpoint (and confirm it's really a start
-- bit, not a glitch) -> from there, every subsequent midpoint is exactly one
-- full bit period later, so a plain counter keeps every following sample
-- correctly centred without ever looking at the line to resynchronise again.

entity uart_rx is
    generic (
        CLKS_PER_BIT : integer := 4
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        rx       : in  std_logic;                     -- serial line — idles '1'
        rx_data  : out std_logic_vector(7 downto 0);
        rx_valid : out std_logic                       -- 1-cycle pulse when a byte lands
    );
end entity uart_rx;

architecture rtl of uart_rx is
    type state_t is (IDLE, START_BIT, DATA_BITS, STOP_BIT);
    signal state     : state_t := IDLE;
    signal clk_count : integer range 0 to CLKS_PER_BIT := 0;
    signal bit_index : integer range 0 to 7 := 0;
    signal shift_reg : std_logic_vector(7 downto 0) := (others => '0');
    signal data_reg  : std_logic_vector(7 downto 0) := (others => '0');
    signal valid_reg : std_logic := '0';

    constant HALF_BIT : integer := CLKS_PER_BIT / 2;
begin
    process (clk)
    begin
        if rising_edge(clk) then
            valid_reg <= '0';  -- default: 1-cycle pulse, cleared unless set below

            if reset = '1' then
                state     <= IDLE;
                clk_count <= 0;
                bit_index <= 0;
            else
                case state is
                    when IDLE =>
                        if rx = '0' then               -- falling edge: candidate start bit
                            state     <= START_BIT;
                            clk_count <= 0;
                        end if;

                    when START_BIT =>
                        if clk_count = HALF_BIT - 1 then
                            if rx = '0' then             -- confirmed at the midpoint: real start bit
                                clk_count <= 0;
                                bit_index <= 0;
                                state     <= DATA_BITS;
                            else                          -- was just a glitch — abandon, back to idle
                                state <= IDLE;
                            end if;
                        else
                            clk_count <= clk_count + 1;
                        end if;

                    when DATA_BITS =>
                        if clk_count = CLKS_PER_BIT - 1 then
                            clk_count <= 0;
                            shift_reg(bit_index) <= rx;   -- sample at this bit's midpoint
                            if bit_index = 7 then
                                state <= STOP_BIT;
                            else
                                bit_index <= bit_index + 1;
                            end if;
                        else
                            clk_count <= clk_count + 1;
                        end if;

                    when STOP_BIT =>
                        if clk_count = CLKS_PER_BIT - 1 then
                            if rx = '1' then              -- valid stop bit: frame is good
                                data_reg  <= shift_reg;
                                valid_reg <= '1';
                            end if;
                            -- an invalid stop bit (rx='0') is a framing error — this module
                            -- simply drops the byte; a production UART would flag it.
                            state     <= IDLE;
                            clk_count <= 0;
                        else
                            clk_count <= clk_count + 1;
                        end if;
                end case;
            end if;
        end if;
    end process;

    rx_data  <= data_reg;
    rx_valid <= valid_reg;
end architecture rtl;
