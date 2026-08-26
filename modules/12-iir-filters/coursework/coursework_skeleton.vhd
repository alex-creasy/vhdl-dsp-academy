-- ============================================================
-- COURSEWORK: Saturating Accumulator
-- Module 12 - IIR Filters & Stability
--
-- Takes Example 2's unstable accumulator and adds saturation - reusing
-- Module 9's saturating-adder technique, now applied to a feedback loop
-- instead of two independent inputs.
--
-- IMPORTANT NUANCE: saturating this accumulator does NOT make it stable
-- in the true DSP sense. It just prevents the dangerous silent-wraparound
-- glitch from Example 2 - the value gets safely "stuck" at the rail
-- instead of flipping to a huge value of the opposite sign. A real
-- filter that needs genuine stability should still be designed with
-- feedback gain < 1 (like Example 1), not rely on saturation as a
-- substitute. Saturation is a safety net, not a design strategy.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity iir_accum_saturate is
    generic (
        DATA_WIDTH : integer := 8
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity iir_accum_saturate;

architecture rtl of iir_accum_saturate is
    signal x_s      : signed(DATA_WIDTH-1 downto 0);
    signal y_reg    : signed(DATA_WIDTH-1 downto 0) := (others => '0');
    signal sum_wide : signed(DATA_WIDTH downto 0);  -- one extra bit: enough headroom to DETECT overflow
begin
    x_s <= signed(x_in);
    sum_wide <= resize(y_reg, DATA_WIDTH+1) + resize(x_s, DATA_WIDTH+1);  -- given

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_reg <= (others => '0');
            else
                -- TODO: same saturation logic as Module 9's coursework, just
                -- assigning to y_reg (the feedback register) instead of a
                -- plain combinational output:
                --
                -- if sum_wide > <max representable value for DATA_WIDTH bits> then
                --     y_reg <= <max value>
                -- elsif sum_wide < <min representable value> then
                --     y_reg <= <min value>
                -- else
                --     y_reg <= sum_wide(DATA_WIDTH-1 downto 0)
                --
                -- Hint: for a generic DATA_WIDTH, the max/min values are most
                -- easily written as to_signed(2**(DATA_WIDTH-1) - 1, DATA_WIDTH)
                -- and to_signed(-(2**(DATA_WIDTH-1)), DATA_WIDTH) rather than
                -- hardcoded 127/-128 - that keeps it correct if DATA_WIDTH
                -- ever changes from its default of 8.

            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
end architecture rtl;
