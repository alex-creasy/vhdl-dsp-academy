library ieee;
use ieee.std_logic_1164.all;

entity i2c_transaction_coursework is
    generic (
        START_DELAY : integer := 4    -- cycles for ex1 (HOLD_CYCLES=2) to reach S_STARTED
    );
    port (
        clk          : in    std_logic;
        reset        : in    std_logic;
        begin_tx     : in    std_logic;
        tx_byte      : in    std_logic_vector(7 downto 0);
        sda          : inout std_logic;                    -- shared with the byte-shift stage
        ack_received : out   std_logic;
        tx_done      : out   std_logic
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
                        if begin_tx = '1' then
                            gen_start_p <= '1';
                            delay_count <= 0;
                            state       <= S_STARTING;
                        end if;

                    when S_STARTING =>
                        if delay_count = START_DELAY - 1 then
                            send_byte_p <= '1';
                            state       <= S_SENDING;
                        else
                            delay_count <= delay_count + 1;
                        end if;

                    when S_SENDING =>
                        if ex2_done = '1' then
                            ack_reg    <= ex2_ack;
                            gen_stop_p <= '1';
                            state      <= S_STOPPING;
                        end if;

                    when S_STOPPING =>
                        if ex1_busy = '0' then
                            done_p <= '1';
                            state  <= S_DONE;
                        end if;

                    when S_DONE =>
                        state <= S_IDLE;
                end case;
            end if;
        end if;
    end process;

    ack_received <= ack_reg;
    tx_done      <= done_p;
end architecture rtl;
