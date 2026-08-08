library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Functionally identical to ex1_mac_unit - same interface, same eventual
-- result - but the multiply and the accumulate now happen in SEPARATE
-- clock cycles (stage 1: register the product; stage 2: add it into the
-- accumulator) rather than both combinationally within one cycle.
--
-- This is the core idea of pipelining: breaking one long combinational
-- chain (multiply THEN add) into two shorter, registered stages, each of
-- which only has to settle within one (now shorter) clock period. The
-- trade-off: results now appear 2 clock cycles after the corresponding
-- input is presented, instead of 1 - MORE latency, in exchange for the
-- ability to run at a HIGHER clock frequency, since neither stage alone
-- has as much combinational delay as the original single-cycle version.
--
-- Notice `enable` itself has to travel through the pipeline alongside the
-- data (enable_stage1) - it can't just gate the final add directly,
-- because by the time a value reaches stage 2, its ORIGINAL enable from
-- when it entered stage 1 is what should still apply, not whatever
-- `enable` happens to be on the current cycle.
--
-- KNOWN SIMPLIFICATION: `clear` here resets the accumulator immediately,
-- but doesn't flush anything already "in flight" in stage 1 - a value
-- already sitting in product_reg will still try to accumulate on the next
-- cycle, into whatever the (now-cleared) accumulator holds. Properly
-- flushing a pipeline on reset is a real design concern, just beyond this
-- module's scope.

entity mac_unit_pipelined is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 24
    );
    port (
        clk    : in  std_logic;
        clear  : in  std_logic;
        enable : in  std_logic;
        a, b   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        acc    : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity mac_unit_pipelined;

architecture rtl of mac_unit_pipelined is
    signal a_s, b_s        : signed(DATA_WIDTH-1 downto 0);
    signal product_comb    : signed(2*DATA_WIDTH-1 downto 0);

    -- stage 1 registers
    signal product_reg     : signed(2*DATA_WIDTH-1 downto 0) := (others => '0');
    signal enable_stage1   : std_logic := '0';

    -- stage 2 register (the accumulator itself)
    signal acc_i           : signed(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    a_s <= signed(a);
    b_s <= signed(b);
    product_comb <= a_s * b_s;

    -- stage 1: register the product and the enable that accompanies it
    stage1: process (clk)
    begin
        if rising_edge(clk) then
            product_reg   <= product_comb;
            enable_stage1 <= enable;
        end if;
    end process stage1;

    -- stage 2: accumulate, gated by the PIPELINED enable, not the raw input
    stage2: process (clk)
    begin
        if rising_edge(clk) then
            if clear = '1' then
                acc_i <= (others => '0');
            elsif enable_stage1 = '1' then
                acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
            end if;
        end if;
    end process stage2;

    acc <= std_logic_vector(acc_i);
end architecture rtl;
