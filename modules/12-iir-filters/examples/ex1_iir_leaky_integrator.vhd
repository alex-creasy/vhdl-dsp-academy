library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A "leaky integrator" - a genuinely common, hardware-cheap 1st-order IIR
-- lowpass filter that needs NO multiplier at all:
--
--     y[n] = y[n-1] + (x[n] - y[n-1]) >> SHIFT
--
-- Each cycle, y moves a SHIFT-determined fraction of the way from its
-- current value toward x - a classic exponential approach/smoothing
-- behaviour. SHIFT controls the "speed": larger SHIFT = slower, smoother
-- response. This is the first entity in this course with genuine
-- FEEDBACK - y[n-1] (the previous output) directly feeds into computing
-- y[n], which is the defining trait of an IIR filter (contrast with
-- every FIR in Module 11, which only ever looked at past INPUTS).

entity iir_leaky_integrator is
    generic (
        DATA_WIDTH : integer := 8;
        SHIFT      : integer := 2  -- larger = slower/smoother convergence
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out : out std_logic_vector(DATA_WIDTH downto 0)  -- one extra bit of headroom, kept permanently
    );
end entity iir_leaky_integrator;

architecture rtl of iir_leaky_integrator is
    signal x_s     : signed(DATA_WIDTH-1 downto 0);
    signal y_reg   : signed(DATA_WIDTH downto 0) := (others => '0');
    signal diff    : signed(DATA_WIDTH downto 0);
    signal shifted : signed(DATA_WIDTH downto 0);
begin
    x_s <= signed(x_in);

    diff    <= resize(x_s, DATA_WIDTH+1) - y_reg;
    shifted <= shift_right(diff, SHIFT);  -- arithmetic (sign-extending) shift - floor division by 2^SHIFT

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_reg <= (others => '0');
            else
                y_reg <= y_reg + shifted;
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
end architecture rtl;
