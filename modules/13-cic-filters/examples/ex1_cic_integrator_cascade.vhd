library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A CIC filter's INTEGRATOR stage is, structurally, exactly Module 12's
-- "unstable" accumulator (y[n] = y[n-1] + x[n]) - deliberately reused
-- here, because that's genuinely what it is. This shows TWO of them
-- cascaded (chained in series), which is exactly how CIC filters scale
-- to sharper filtering: more integrator stages, each running at the full
-- input rate. On their own, integrators grow without bound (same
-- "unstable" behaviour as Module 12) - CIC filters manage this by always
-- following N integrators with N matching comb stages (Example 2) after
-- a rate change, which brings the growth back down. Individually
-- unbounded, but the overall cascade is a proper, bounded filter.

entity cic_integrator_cascade is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 16  -- generous headroom, since integrators accumulate
    );
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        x_in   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out  : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity cic_integrator_cascade;

architecture rtl of cic_integrator_cascade is
    signal x_s          : signed(DATA_WIDTH-1 downto 0);
    signal integrator1  : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal integrator2  : signed(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    x_s <= signed(x_in);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                integrator1 <= (others => '0');
                integrator2 <= (others => '0');
            else
                integrator1 <= integrator1 + resize(x_s, ACC_WIDTH);
                integrator2 <= integrator2 + integrator1;  -- stage 2 integrates stage 1's OLD output
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(integrator2);
end architecture rtl;
