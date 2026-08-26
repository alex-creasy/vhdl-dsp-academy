-- ============================================================
-- COURSEWORK: Sequence a Full I2C Transaction
-- Module 29 - I2C Communication
--
-- Example 1 generates START/STOP; Example 2 shifts one byte and checks
-- its ACK. Neither one knows the other exists - sequencing them into one
-- real transaction (START -> send byte -> check ACK -> STOP) is this
-- coursework's job, and it's a genuinely new skill: a small FSM that waits
-- on OTHER components' own handshakes (a fixed delay for Example 1's
-- timing, then a real done/busy handshake for the rest) rather than doing
-- any of the low-level bit shifting itself.
--
-- Both sub-components are already instantiated below. Fill in the TODOs
-- in the process to sequence them correctly.
-- Target time: ~25 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity i2c_transaction_coursework is
    generic (
        START_DELAY : integer := 4    -- cycles for Example 1 (HOLD_CYCLES=2) to reach S_STARTED
    );
    port (
        clk          : in    std_logic;
        reset        : in    std_logic;
        begin_tx     : in    std_logic;                    -- pulse to begin a transaction
        tx_byte      : in    std_logic_vector(7 downto 0);
        sda          : inout std_logic;                    -- shared with the byte-shift stage
        ack_received : out   std_logic;
        tx_done      : out   std_logic                      -- 1-cycle pulse when the whole transaction ends
    );
end entity i2c_transaction_coursework;

architecture rtl of i2c_transaction_coursework is
    component i2c_start_stop_gen is
        generic (HOLD_CYCLES : integer := 2);
        port (
            clk : in std_logic; reset : in std_logic;
            gen_start : in std_logic; gen_stop : in std_logic;
            sda : out std_logic; scl : out std_logic; busy : out std_logic
        );
    end component;

    component i2c_byte_shift is
        generic (HOLD_CYCLES : integer := 2);
        port (
            clk : in std_logic; reset : in std_logic;
            send_byte : in std_logic; data : in std_logic_vector(7 downto 0);
            sda : inout std_logic; scl : out std_logic;
            ack_received : out std_logic; done : out std_logic
        );
    end component;

    type state_t is (S_IDLE, S_STARTING, S_SENDING, S_STOPPING, S_DONE);
    signal state       : state_t := S_IDLE;
    signal delay_count : integer range 0 to START_DELAY := 0;

    signal gen_start_p, gen_stop_p, send_byte_p, done_p : std_logic := '0';
    signal ex1_busy, ex2_done, ex2_ack : std_logic;
    signal ack_reg : std_logic := '0';
begin
    starter: i2c_start_stop_gen
        generic map (HOLD_CYCLES => 2)
        port map (clk => clk, reset => reset, gen_start => gen_start_p, gen_stop => gen_stop_p,
                   sda => open, scl => open, busy => ex1_busy);

    sender: i2c_byte_shift
        generic map (HOLD_CYCLES => 2)
        port map (clk => clk, reset => reset, send_byte => send_byte_p, data => tx_byte,
                   sda => sda, scl => open, ack_received => ex2_ack, done => ex2_done);

    process (clk)
    begin
        if rising_edge(clk) then
            gen_start_p <= '0';
            gen_stop_p  <= '0';
            send_byte_p <= '0';
            done_p      <= '0';

            if reset = '1' then
                state       <= S_IDLE;
                delay_count <= 0;
            else
                case state is
                    when S_IDLE =>
                        -- TODO: on begin_tx='1', pulse gen_start_p, reset
                        -- delay_count to 0, and move to S_STARTING.

                    when S_STARTING =>
                        -- TODO: count delay_count up each cycle. Once it
                        -- reaches START_DELAY-1, pulse send_byte_p and move
                        -- to S_SENDING (this is the fixed wait for Example
                        -- 1's START condition to genuinely complete).

                    when S_SENDING =>
                        -- TODO: wait for ex2_done='1' (a real handshake -
                        -- no fixed count needed here). When it arrives,
                        -- latch ex2_ack into ack_reg, pulse gen_stop_p, and
                        -- move to S_STOPPING.

                    when S_STOPPING =>
                        -- TODO: wait for ex1_busy='0' (Example 1's own
                        -- handshake confirming STOP fully completed). When
                        -- it drops, pulse done_p and move to S_DONE.

                    when S_DONE =>
                        state <= S_IDLE;
                end case;
            end if;
        end if;
    end process;

    ack_received <= ack_reg;
    tx_done      <= done_p;
end architecture rtl;
