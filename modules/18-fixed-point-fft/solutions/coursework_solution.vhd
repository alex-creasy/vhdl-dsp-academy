-- ============================================================
-- REFERENCE SOLUTION - apply a window to a stream
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- Twenty lines, one multiplier and a 16-entry table. The whole
-- difference between an FFT that answers your question and one that
-- answers a different one very accurately.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity window_mult is
    generic (
        W : integer := 16;
        N : integer := 16
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        en    : in  std_logic;
        x_in  : in  std_logic_vector(W-1 downto 0);
        y_out : out std_logic_vector(W-1 downto 0);
        valid : out std_logic;
        idx   : out std_logic_vector(3 downto 0)
    );
end entity window_mult;

architecture rtl of window_mult is
    type coeff_t is array (0 to 15) of integer;
    constant HANN : coeff_t := (
            0,  1416,  5421, 11321, 18096, 24575, 29638, 32409,
        32409, 29638, 24575, 18096, 11321,  5421,  1416,     0);

    signal cnt  : unsigned(3 downto 0) := (others => '0');
    signal prod : signed(W+15 downto 0);
begin

    idx <= std_logic_vector(cnt);

    -- The window position. Wraps at N, which is what makes this window
    -- one block after another rather than a single shot.
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                cnt <= (others => '0');
            elsif en = '1' then
                if cnt = N-1 then
                    cnt <= (others => '0');
                else
                    cnt <= cnt + 1;
                end if;
            end if;
        end if;
    end process;

    -- One multiplier. numeric_std gives the full W+16 bits.
    prod <= signed(x_in) * to_signed(HANN(to_integer(cnt)), 16);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                y_out <= (others => '0');
                valid <= '0';
            else
                -- Round half up, then take the top W bits. Truncating
                -- here would bias every sample downward, and because
                -- every window coefficient is positive the bias would
                -- not cancel over the block -- it would appear as a DC
                -- term in bin 0 of the transform.
                y_out <= std_logic_vector(
                             resize(shift_right(prod + to_signed(2**14, W+16), 15), W));
                valid <= en;
            end if;
        end if;
    end process;

end architecture rtl;
