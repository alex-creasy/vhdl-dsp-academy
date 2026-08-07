library ieee;
use ieee.std_logic_1164.all;

-- Shifts one byte out on SDA, MSB-first, synchronized to a self-generated
-- SCL — then does the genuinely new thing UART and SPI never needed: lets
-- go of the bus entirely and asks whoever's listening to answer.
--
-- After the 8 data bits, the master RELEASES sda (drives 'Z' instead of a
-- level) for one more bit-time and just watches the wire. A receiver that
-- got the byte pulls sda low during that window — an ACK. If nothing pulls
-- it low, it reads back whatever a pull-up (or, in plain simulation with
-- nothing else driving it, unresolved 'Z') leaves it at — a NACK. This
-- release-and-listen turn-taking on a single shared wire is only possible
-- because I2C is open-drain: nobody but the current bit's "owner" ever
-- actively drives a HIGH onto the bus.

entity i2c_byte_shift is
    generic (
        HOLD_CYCLES : integer := 2
    );
    port (
        clk          : in    std_logic;
        reset        : in    std_logic;
        send_byte    : in    std_logic;                 -- pulse to begin
        data         : in    std_logic_vector(7 downto 0);
        sda          : inout std_logic;
        scl          : out   std_logic;
        ack_received : out   std_logic;                 -- '1' = ACK (slave pulled sda low)
        done         : out   std_logic                  -- 1-cycle pulse when finished
    );
end entity i2c_byte_shift;

architecture rtl of i2c_byte_shift is
    type state_t is (S_IDLE, S_BIT_LOW, S_BIT_HIGH, S_ACK_LOW, S_ACK_HIGH, S_DONE);
    signal state     : state_t := S_IDLE;
    signal count     : integer range 0 to HOLD_CYCLES := 0;
    signal bit_index : integer range 0 to 7 := 0;
    signal shift_reg : std_logic_vector(7 downto 0) := (others => '0');
    signal scl_reg   : std_logic := '1';
    signal drive_en  : std_logic := '0';                 -- '1' while actively driving sda
    signal ack_reg   : std_logic := '0';
    signal done_reg  : std_logic := '0';
begin
    process (clk)
    begin
        if rising_edge(clk) then
            done_reg <= '0';  -- default: 1-cycle pulse

            if reset = '1' then
                state    <= S_IDLE;
                scl_reg  <= '1';
                drive_en <= '0';
                count    <= 0;
            else
                case state is
                    when S_IDLE =>
                        scl_reg  <= '1';
                        drive_en <= '0';
                        if send_byte = '1' then
                            shift_reg <= data;
                            bit_index <= 7;
                            drive_en  <= '1';
                            state     <= S_BIT_LOW;
                            count     <= 0;
                        end if;

                    when S_BIT_LOW =>
                        scl_reg <= '0';                  -- data must only change while SCL is low
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            state <= S_BIT_HIGH;
                        else
                            count <= count + 1;
                        end if;

                    when S_BIT_HIGH =>
                        scl_reg <= '1';                  -- a receiver samples while SCL is high
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            if bit_index = 0 then
                                drive_en <= '0';           -- release sda for the ack bit
                                state    <= S_ACK_LOW;
                            else
                                bit_index <= bit_index - 1;
                                shift_reg <= shift_reg(6 downto 0) & '0';
                                state     <= S_BIT_LOW;
                            end if;
                        else
                            count <= count + 1;
                        end if;

                    when S_ACK_LOW =>
                        scl_reg <= '0';
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            state <= S_ACK_HIGH;
                        else
                            count <= count + 1;
                        end if;

                    when S_ACK_HIGH =>
                        scl_reg <= '1';
                        if count = 0 then
                            -- explicit comparison (not `not sda`): sda may be 'Z' when nothing
                            -- pulls it low, and `not 'Z'` is 'X' in std_logic, not '0'
                            if sda = '0' then
                                ack_reg <= '1';             -- ACK: something pulled sda low
                            else
                                ack_reg <= '0';             -- NACK: nothing did
                            end if;
                        end if;
                        if count = HOLD_CYCLES - 1 then
                            count    <= 0;
                            done_reg <= '1';
                            state    <= S_DONE;
                        else
                            count <= count + 1;
                        end if;

                    when S_DONE =>
                        state <= S_IDLE;
                end case;
            end if;
        end if;
    end process;

    sda <= shift_reg(7) when drive_en = '1' else 'Z';
    scl <= scl_reg;
    ack_received <= ack_reg;
    done <= done_reg;
end architecture rtl;
