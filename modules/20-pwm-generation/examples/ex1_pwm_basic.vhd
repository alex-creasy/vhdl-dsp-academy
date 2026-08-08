library ieee;
use ieee.std_logic_1164.all;

-- The simplest possible PWM generator: a free-running counter and a
-- comparator - Module 1's comparator and Module 2's counter, combined.
-- pwm_out is high while the counter is below DUTY, low otherwise, so the
-- fraction of each period spent high is exactly DUTY/PERIOD.
--
-- PWM_FREQUENCY = CLK_FREQ_HZ / PERIOD; RESOLUTION (distinct duty steps
-- available) = PERIOD. Raising the frequency at a fixed clock lowers the
-- available resolution - a genuine trade-off, not a free lunch.

entity pwm_basic is
    generic (
        PERIOD : integer := 8;
        DUTY   : integer := 3          -- 0 <= DUTY <= PERIOD
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        pwm_out : out std_logic
    );
end entity pwm_basic;

architecture rtl of pwm_basic is
    signal counter : integer range 0 to PERIOD - 1 := 0;
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                counter <= 0;
            elsif counter = PERIOD - 1 then
                counter <= 0;
            else
                counter <= counter + 1;
            end if;
        end if;
    end process;

    pwm_out <= '1' when counter < DUTY else '0';
end architecture rtl;
