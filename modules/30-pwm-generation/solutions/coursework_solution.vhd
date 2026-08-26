library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity pwm_breathe_coursework is
    generic (
        PERIOD : integer := 8
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        pwm_out  : out std_logic;
        duty_out : out std_logic_vector(3 downto 0)   -- exposed for observation/testing
    );
end entity pwm_breathe_coursework;

architecture rtl of pwm_breathe_coursework is
    component pwm_glitchless is
        generic (PERIOD : integer := 8);
        port (
            clk : in std_logic; reset : in std_logic;
            new_duty : in std_logic_vector(3 downto 0);
            pwm_out : out std_logic
        );
    end component;

    signal ramp_counter : integer range 0 to PERIOD - 1 := 0;
    signal duty_val      : integer range 0 to PERIOD := 0;
    signal direction      : std_logic := '1';   -- '1' = counting up, '0' = counting down
    signal new_duty       : std_logic_vector(3 downto 0);
begin

    pwm_inst: pwm_glitchless
        generic map (PERIOD => PERIOD)
        port map (clk => clk, reset => reset, new_duty => new_duty, pwm_out => pwm_out);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                ramp_counter <= 0;
                duty_val     <= 0;
                direction    <= '1';
            elsif ramp_counter = PERIOD - 1 then
                ramp_counter <= 0;
                if direction = '1' then
                    if duty_val = PERIOD then
                        direction <= '0';
                        duty_val  <= duty_val - 1;
                    else
                        duty_val <= duty_val + 1;
                    end if;
                else
                    if duty_val = 0 then
                        direction <= '1';
                        duty_val  <= duty_val + 1;
                    else
                        duty_val <= duty_val - 1;
                    end if;
                end if;
            else
                ramp_counter <= ramp_counter + 1;
            end if;
        end if;
    end process;

    new_duty <= std_logic_vector(to_unsigned(duty_val, 4));
    duty_out <= new_duty;
end architecture rtl;
