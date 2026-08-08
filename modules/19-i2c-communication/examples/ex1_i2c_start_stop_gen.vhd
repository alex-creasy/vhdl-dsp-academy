library ieee;
use ieee.std_logic_1164.all;

-- Generates I2C's two special bus conditions on SDA/SCL. Everywhere else
-- in an I2C transfer, SDA is only allowed to change while SCL is LOW -
-- that's what makes these two specific exceptions unambiguous framing
-- markers, exactly the role UART's start/stop BITS play, just implemented
-- as unusual SDA transitions instead of dedicated bit slots:
--
--   START : SDA falls while SCL is HIGH   (idle -> bus now active)
--   STOP  : SDA rises while SCL is HIGH   (bus active -> idle again)
--
-- This example drives sda/scl directly (push-pull) to keep the timing
-- fundamentals clear on their own; Example 2 introduces the genuine
-- open-drain / resolved-wire behaviour I2C actually needs once a slave
-- has to drive an ACK bit back.

entity i2c_start_stop_gen is
    generic (
        HOLD_CYCLES : integer := 2
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        gen_start : in  std_logic;                    -- pulse: begin a transaction
        gen_stop  : in  std_logic;                    -- pulse: end a transaction
        sda       : out std_logic;
        scl       : out std_logic;
        busy      : out std_logic                      -- high from START until STOP completes
    );
end entity i2c_start_stop_gen;

architecture rtl of i2c_start_stop_gen is
    type state_t is (S_IDLE, S_START1, S_START2, S_STARTED, S_STOP1, S_STOP2);
    signal state : state_t := S_IDLE;
    signal count : integer range 0 to HOLD_CYCLES := 0;
    signal sda_reg, scl_reg, busy_reg : std_logic := '1';
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state    <= S_IDLE;
                sda_reg  <= '1';
                scl_reg  <= '1';
                busy_reg <= '0';
                count    <= 0;
            else
                case state is
                    when S_IDLE =>
                        sda_reg  <= '1';
                        scl_reg  <= '1';
                        busy_reg <= '0';
                        if gen_start = '1' then
                            state <= S_START1;
                            count <= 0;
                        end if;

                    when S_START1 =>
                        sda_reg  <= '0';               -- SDA falls; SCL still '1' -- this IS the START condition
                        busy_reg <= '1';
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            state <= S_START2;
                        else
                            count <= count + 1;
                        end if;

                    when S_START2 =>
                        scl_reg <= '0';                 -- now bring SCL low, ready for clocking bits
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            state <= S_STARTED;
                        else
                            count <= count + 1;
                        end if;

                    when S_STARTED =>
                        if gen_stop = '1' then
                            state <= S_STOP1;
                            count <= 0;
                        end if;

                    when S_STOP1 =>
                        scl_reg <= '1';                 -- raise SCL back high while SDA still '0'
                        if count = HOLD_CYCLES - 1 then
                            count <= 0;
                            state <= S_STOP2;
                        else
                            count <= count + 1;
                        end if;

                    when S_STOP2 =>
                        sda_reg <= '1';                 -- SDA rises; SCL still '1' -- this IS the STOP condition
                        if count = HOLD_CYCLES - 1 then
                            count    <= 0;
                            busy_reg <= '0';
                            state    <= S_IDLE;
                        else
                            count <= count + 1;
                        end if;
                end case;
            end if;
        end if;
    end process;

    sda  <= sda_reg;
    scl  <= scl_reg;
    busy <= busy_reg;
end architecture rtl;
