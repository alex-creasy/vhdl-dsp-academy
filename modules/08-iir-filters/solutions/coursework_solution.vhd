-- ============================================================
-- REFERENCE SOLUTION - Saturating Accumulator
-- Try the exercise yourself first (coursework_skeleton.vhd).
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
    signal sum_wide : signed(DATA_WIDTH downto 0);

    constant MAX_VAL : signed(DATA_WIDTH-1 downto 0) := to_signed(2**(DATA_WIDTH-1) - 1, DATA_WIDTH);
    constant MIN_VAL : signed(DATA_WIDTH-1 downto 0) := to_signed(-(2**(DATA_WIDTH-1)), DATA_WIDTH);
begin
    x_s <= signed(x_in);
    sum_wide <= resize(y_reg, DATA_WIDTH+1) + resize(x_s, DATA_WIDTH+1);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_reg <= (others => '0');
            else
                if sum_wide > resize(MAX_VAL, DATA_WIDTH+1) then
                    y_reg <= MAX_VAL;
                elsif sum_wide < resize(MIN_VAL, DATA_WIDTH+1) then
                    y_reg <= MIN_VAL;
                else
                    y_reg <= sum_wide(DATA_WIDTH-1 downto 0);
                end if;
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
end architecture rtl;
