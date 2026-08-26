library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- One stage of a CORDIC (COordinate Rotation DIgital Computer) rotator -
-- rotates a vector (x, y) by a small, fixed angle using only a shift and
-- an add/subtract. No multiplier at all, continuing the theme from
-- Module 12 (leaky integrator) and Module 13 (CIC filters).
--
-- SHIFT selects which iteration this is (0, 1, 2, ...) - each iteration
-- rotates by a progressively smaller angle (arctan(2^-SHIFT)), and
-- chaining several of them (Example 2, and this module's coursework)
-- converges toward an arbitrary target rotation.
--
-- d = '1' rotates "positive" (adds), d = '0' rotates "negative" (subtracts).
-- Real CORDIC drives d from the sign of an accumulated angle register, so
-- the vector converges toward a specific target angle rather than a fixed
-- one - this single stage is the reusable building block for that.

entity cordic_stage is
    generic (
        WIDTH : integer := 8;
        SHIFT : integer := 0  -- iteration index: SHIFT=0 rotates by 45 deg, SHIFT=1 by ~26.57 deg, ...
    );
    port (
        clk   : in  std_logic;
        d     : in  std_logic;  -- '1' = rotate positive, '0' = rotate negative
        x_in  : in  std_logic_vector(WIDTH-1 downto 0);
        y_in  : in  std_logic_vector(WIDTH-1 downto 0);
        x_out : out std_logic_vector(WIDTH downto 0);  -- one extra bit: a CORDIC stage's gain is always > 1
        y_out : out std_logic_vector(WIDTH downto 0)
    );
end entity cordic_stage;

architecture rtl of cordic_stage is
    signal x_s, y_s               : signed(WIDTH-1 downto 0);
    signal x_shifted, y_shifted   : signed(WIDTH-1 downto 0);
    signal x_next, y_next         : signed(WIDTH downto 0) := (others => '0');
begin
    x_s <= signed(x_in);
    y_s <= signed(y_in);

    -- SHIFT=0 is a no-op shift (divide by 2^0 = 1) - the very first
    -- iteration needs no shift at all, which is exactly why it's the
    -- cleanest possible example: pure integer add/subtract, no rounding.
    x_shifted <= shift_right(x_s, SHIFT);
    y_shifted <= shift_right(y_s, SHIFT);

    process (clk)
    begin
        if rising_edge(clk) then
            if d = '1' then
                x_next <= resize(x_s, WIDTH+1) - resize(y_shifted, WIDTH+1);
                y_next <= resize(y_s, WIDTH+1) + resize(x_shifted, WIDTH+1);
            else
                x_next <= resize(x_s, WIDTH+1) + resize(y_shifted, WIDTH+1);
                y_next <= resize(y_s, WIDTH+1) - resize(x_shifted, WIDTH+1);
            end if;
        end if;
    end process;

    x_out <= std_logic_vector(x_next);
    y_out <= std_logic_vector(y_next);
end architecture rtl;
