library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- The SAME h = [1, 2, 1] filter as Example 1, but built structurally so
-- the tap count, data width, and coefficient width are all generics -
-- one multiplier per tap is instantiated with a `for...generate` loop
-- instead of being hand-written three times. This is the pattern the
-- coursework asks you to reapply for a different (5-tap) kernel.
--
-- Coefficients are still hardcoded inside the architecture for this
-- example (not passed in as a generic) - parameterizing tap COUNT and
-- widths already covers the main new idea (generate); parameterizing
-- coefficient VALUES too adds real VHDL complexity (array-typed generics)
-- for limited extra teaching value at this stage.

entity fir_generic is
    generic (
        NUM_TAPS    : integer := 3;
        DATA_WIDTH  : integer := 8;
        COEFF_WIDTH : integer := 3
    );
    port (
        clk   : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        -- generous, always-safe width: one extra bit of headroom per tap,
        -- more than covers the true worst case (which only needs
        -- ceil(log2(NUM_TAPS)) extra bits) - simple to reason about at
        -- the cost of a few unused bits; production code would use the
        -- tighter bound.
        y_out : out std_logic_vector(DATA_WIDTH+COEFF_WIDTH+NUM_TAPS-1 downto 0)
    );
end entity fir_generic;

architecture rtl of fir_generic is
    type coeff_array_t is array (0 to NUM_TAPS-1) of signed(COEFF_WIDTH-1 downto 0);
    constant H : coeff_array_t := (to_signed(1, COEFF_WIDTH), to_signed(2, COEFF_WIDTH), to_signed(1, COEFF_WIDTH));

    type sample_array_t is array (0 to NUM_TAPS-1) of signed(DATA_WIDTH-1 downto 0);
    signal taps : sample_array_t := (others => (others => '0'));

    constant PROD_WIDTH : integer := DATA_WIDTH + COEFF_WIDTH;
    type product_array_t is array (0 to NUM_TAPS-1) of signed(PROD_WIDTH-1 downto 0);
    signal products : product_array_t;

    constant SUM_WIDTH : integer := DATA_WIDTH + COEFF_WIDTH + NUM_TAPS;
    signal y_s : signed(SUM_WIDTH-1 downto 0);
begin
    -- tapped delay line, generalized to any NUM_TAPS with a loop
    process (clk)
    begin
        if rising_edge(clk) then
            taps(0) <= signed(x_in);
            for i in 1 to NUM_TAPS-1 loop
                taps(i) <= taps(i-1);
            end loop;
        end if;
    end process;

    -- one multiplier per tap - built with generate rather than hand-written
    gen_mults: for i in 0 to NUM_TAPS-1 generate
        products(i) <= taps(i) * H(i);
    end generate gen_mults;

    -- sum all products - a process with a loop is simplest and perfectly
    -- synthesizable; an adder TREE (better for timing at high tap counts)
    -- is a natural next step once you're deliberately optimizing critical path
    sum_proc: process (products)
        variable acc : signed(SUM_WIDTH-1 downto 0);
    begin
        acc := (others => '0');
        for i in 0 to NUM_TAPS-1 loop
            acc := acc + resize(products(i), SUM_WIDTH);
        end loop;
        y_s <= acc;
    end process sum_proc;

    y_out <= std_logic_vector(y_s);
end architecture rtl;
