library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A generic multiply-accumulate unit: y <= y + (a * b), gated by `enable`,
-- resettable via `clear`. Full precision is kept in the accumulator (the
-- product is never rounded before adding) — accumulate at full precision
-- and round only once, at the very end, if/when you need to. Rounding
-- every intermediate step compounds error across every accumulation.

entity mac_unit is
    generic (
        DATA_WIDTH : integer := 8;   -- width of each input operand
        ACC_WIDTH  : integer := 24   -- accumulator width — generous headroom by design
    );
    port (
        clk    : in  std_logic;
        clear  : in  std_logic;  -- synchronous: resets the accumulator to 0
        enable : in  std_logic;  -- when high, this cycle's product is added in
        a, b   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        acc    : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity mac_unit;

architecture rtl of mac_unit is
    signal a_s, b_s : signed(DATA_WIDTH-1 downto 0);
    signal product  : signed(2*DATA_WIDTH-1 downto 0);
    signal acc_i    : signed(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    a_s <= signed(a);
    b_s <= signed(b);
    product <= a_s * b_s;  -- combinational: multiply and accumulate both happen within one clock cycle here

    process (clk)
    begin
        if rising_edge(clk) then
            if clear = '1' then
                acc_i <= (others => '0');
            elsif enable = '1' then
                acc_i <= acc_i + resize(product, ACC_WIDTH);
            end if;
        end if;
    end process;

    acc <= std_logic_vector(acc_i);
end architecture rtl;
