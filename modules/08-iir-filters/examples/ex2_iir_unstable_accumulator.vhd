library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- The other side of the stability lesson: y[n] = y[n-1] + x[n], with an
-- implicit feedback "gain" of exactly 1. Unlike Example 1 (where the
-- shift keeps the feedback gain strictly less than 1, guaranteeing
-- convergence), this filter has NOTHING pulling it back toward a stable
-- value — for any nonzero constant input, y grows without bound.
--
-- DATA_WIDTH is deliberately small (5 bits) here, purely so you can watch
-- it actually wrap around within a handful of cycles rather than needing
-- hundreds of cycles to overflow a realistic width. Notice this needs NO
-- special "wraparound logic" in the VHDL below — it's just the ordinary,
-- automatic behaviour of fixed-width signed addition once the true sum
-- exceeds what the width can represent. Same underlying mechanism as
-- Module 2's counter wraparound, now in a feedback/IIR context.

entity iir_unstable_accumulator is
    generic (
        DATA_WIDTH : integer := 5
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity iir_unstable_accumulator;

architecture rtl of iir_unstable_accumulator is
    signal x_s   : signed(DATA_WIDTH-1 downto 0);
    signal y_reg : signed(DATA_WIDTH-1 downto 0) := (others => '0');
begin
    x_s <= signed(x_in);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_reg <= (others => '0');
            else
                y_reg <= y_reg + x_s;  -- no resize, no headroom — this WILL wrap on overflow
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
end architecture rtl;
