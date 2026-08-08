-- ============================================================
-- COURSEWORK: 5-tap FIR Filter, h = [1, 2, 3, 2, 1]
-- Module 07 - FIR Filters
--
-- Same structural pattern as Example 2 (fir_generic) - tapped delay line,
-- one multiplier per tap via generate, a summing loop - reapplied to a
-- different kernel: a 5-tap "triangular" filter. The entity and type
-- declarations are given; fill in the TODOs.
--
-- Note the entity name here is fir5_triangular, deliberately DIFFERENT
-- from Example 2's fir_generic - two entities with the same name would
-- collide if both end up compiled into the same work library.
--
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fir5_triangular is
    generic (
        NUM_TAPS    : integer := 5;
        DATA_WIDTH  : integer := 8;
        COEFF_WIDTH : integer := 3
    );
    port (
        clk   : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out : out std_logic_vector(DATA_WIDTH+COEFF_WIDTH+NUM_TAPS-1 downto 0)
    );
end entity fir5_triangular;

architecture rtl of fir5_triangular is
    type coeff_array_t is array (0 to NUM_TAPS-1) of signed(COEFF_WIDTH-1 downto 0);
    -- TODO: fill in the h = [1, 2, 3, 2, 1] kernel.
    -- Hint: constant H : coeff_array_t := (to_signed(1, COEFF_WIDTH), to_signed(2, COEFF_WIDTH), ...);
    constant H : coeff_array_t := (others => to_signed(0, COEFF_WIDTH));  -- placeholder - replace this

    type sample_array_t is array (0 to NUM_TAPS-1) of signed(DATA_WIDTH-1 downto 0);
    signal taps : sample_array_t := (others => (others => '0'));

    constant PROD_WIDTH : integer := DATA_WIDTH + COEFF_WIDTH;
    type product_array_t is array (0 to NUM_TAPS-1) of signed(PROD_WIDTH-1 downto 0);
    signal products : product_array_t;

    constant SUM_WIDTH : integer := DATA_WIDTH + COEFF_WIDTH + NUM_TAPS;
    signal y_s : signed(SUM_WIDTH-1 downto 0);
begin

    -- TODO: tapped delay line - on rising_edge(clk):
    --   taps(0) <= signed(x_in);
    --   for i in 1 to NUM_TAPS-1 loop
    --       taps(i) <= taps(i-1);
    --   end loop;


    -- TODO: one multiplier per tap, via generate:
    -- gen_mults: for i in 0 to NUM_TAPS-1 generate
    --     products(i) <= taps(i) * H(i);
    -- end generate gen_mults;


    -- TODO: sum all products (a process with a loop, like Example 2):
    -- sum_proc: process (products)
    --     variable acc : signed(SUM_WIDTH-1 downto 0);
    -- begin
    --     acc := (others => '0');
    --     for i in 0 to NUM_TAPS-1 loop
    --         acc := acc + resize(products(i), SUM_WIDTH);
    --     end loop;
    --     y_s <= acc;
    -- end process sum_proc;


    y_out <= std_logic_vector(y_s);
end architecture rtl;
