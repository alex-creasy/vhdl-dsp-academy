library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A 3-tap FIR filter implementing h = [1, 2, 1] - a classic simple
-- "triangular" smoothing kernel. y[n] = h0*x[n] + h1*x[n-1] + h2*x[n-2].
--
-- Coefficients and samples are treated as plain signed integers here
-- (not tied to a specific Q format) purely to keep this first example
-- easy to hand-verify - same "the MAC doesn't care where the binary
-- point is" idea from Modules 9-10.

entity fir3_fixed is
    port (
        clk   : in  std_logic;
        x_in  : in  std_logic_vector(7 downto 0);
        y_out : out std_logic_vector(11 downto 0)
    );
end entity fir3_fixed;

architecture rtl of fir3_fixed is
    constant H0 : signed(2 downto 0) := to_signed(1, 3);
    constant H1 : signed(2 downto 0) := to_signed(2, 3);
    constant H2 : signed(2 downto 0) := to_signed(1, 3);

    signal x_in_s     : signed(7 downto 0);
    -- the tapped delay line: x0 = current sample, x1 = 1 sample ago, x2 = 2 samples ago
    signal x0, x1, x2 : signed(7 downto 0) := (others => '0');
    signal p0, p1, p2 : signed(10 downto 0);  -- each product: 8+3 = 11 bits, exact
    signal y_s        : signed(11 downto 0);
begin
    x_in_s <= signed(x_in);

    process (clk)
    begin
        if rising_edge(clk) then
            x0 <= x_in_s;
            x1 <= x0;
            x2 <= x1;
        end if;
    end process;

    p0 <= x0 * H0;
    p1 <= x1 * H1;
    p2 <= x2 * H2;

    -- widen UP (always safe - sign-extension never loses information)
    -- to a common width with headroom before summing
    y_s <= resize(p0, 12) + resize(p1, 12) + resize(p2, 12);
    y_out <= std_logic_vector(y_s);
end architecture rtl;
