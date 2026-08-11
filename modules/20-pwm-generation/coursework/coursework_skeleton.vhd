-- ============================================================
-- COURSEWORK: Breathing LED - a Duty Ramp Driving a Glitchless PWM
-- Module 20 - PWM Generation
--
-- Example 2's glitchless PWM core is already instantiated for you - your
-- job is the genuinely new piece: a small FSM that ramps a duty value up
-- to PERIOD, back down to 0, and repeats (the classic "breathing LED"
-- effect), feeding it into new_duty once per PWM period.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~25 minutes.
-- ============================================================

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

    -- These are declared for you, because the port map below references
    -- new_duty and a file that does not compile is no use as a starting
    -- point -- you could not run it once to see it fail. Every other
    -- skeleton in this course compiles on day one and fails its checks;
    -- this one asked you to declare new_duty AFTER it had already been
    -- used, so it did not even analyse.
    --
    -- The ranges are part of the design, not boilerplate: duty_val goes
    -- to PERIOD inclusive (fully on) while ramp_counter only reaches
    -- PERIOD-1, and that asymmetry is what makes the ramp reach both
    -- extremes.
    signal ramp_counter : integer range 0 to PERIOD - 1 := 0;
    signal duty_val     : integer range 0 to PERIOD := 0;
    signal direction    : std_logic := '1';   -- '1' = counting up
    signal new_duty     : std_logic_vector(3 downto 0) := (others => '0');

begin

    pwm_inst: pwm_glitchless
        generic map (PERIOD => PERIOD)
        port map (clk => clk, reset => reset, new_duty => new_duty, pwm_out => pwm_out);

    -- TODO: a clocked process that, once per full PERIOD (use your own
    -- ramp_counter - this component doesn't have access to pwm_glitchless's
    -- internal counter, so it tracks period boundaries independently):
    --   - counts ramp_counter 0 up to PERIOD-1, then wraps
    --   - at each wrap: if direction='1' (counting up), increment duty_val,
    --     UNLESS duty_val=PERIOD already, in which case flip direction to
    --     '0' and decrement instead; symmetric logic for direction='0'
    --     (decrement, unless duty_val=0, then flip to '1' and increment)
    --   - on reset: ramp_counter<=0, duty_val<=0, direction<='1'

    -- TODO: new_duty <= std_logic_vector(to_unsigned(duty_val, 4));
    -- TODO: duty_out <= new_duty;
    --
    -- Until you write those two, new_duty stays at its initial value and
    -- the checks fail with duty stuck at 0 -- which is the point: a
    -- skeleton should compile, run, and tell you exactly what is missing.
    duty_out <= (others => '0');

end architecture rtl;
