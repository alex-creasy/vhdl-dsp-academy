library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A CIC filter's COMB (differentiator) stage: y[n] = x[n] - x[n-M],
-- where M is the "differential delay" (almost always 1 or 2 in practice —
-- this example uses M=1). Structurally this is just a 1-deep delay line
-- (Module 2/7's familiar pattern) feeding a subtraction. In a full CIC
-- filter, comb stages run AFTER the rate change (Example 1's integrators
-- run at the high input rate; comb stages run at the low, decimated
-- rate) — this standalone example just shows the comb operation itself,
-- independent of any rate change, which is exactly how it's combined
-- with decimation in this module's coursework.

entity cic_comb is
    generic (
        DATA_WIDTH : integer := 16
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        x_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out : out std_logic_vector(DATA_WIDTH downto 0)  -- one extra bit: a subtraction can need it, same rule as addition
    );
end entity cic_comb;

architecture rtl of cic_comb is
    signal x_s     : signed(DATA_WIDTH-1 downto 0);
    signal x_prev  : signed(DATA_WIDTH-1 downto 0) := (others => '0');
    signal y_s     : signed(DATA_WIDTH downto 0);
begin
    x_s <= signed(x_in);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                x_prev <= (others => '0');
            else
                x_prev <= x_s;
            end if;
        end if;
    end process;

    y_s <= resize(x_s, DATA_WIDTH+1) - resize(x_prev, DATA_WIDTH+1);
    y_out <= std_logic_vector(y_s);
end architecture rtl;
