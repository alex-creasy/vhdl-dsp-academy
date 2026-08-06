-- ============================================================
-- COURSEWORK: Pipelined MAC with a valid_in / valid_out handshake
-- Module 06 — MAC Units & Pipelining
--
-- Extends Example 2's pipelining pattern: instead of a plain `enable`
-- that just gates accumulation, this version uses `valid_in` (same idea,
-- standard streaming-datapath naming) AND exposes `valid_out` — a
-- REGISTERED signal telling downstream logic exactly when `acc` reflects
-- a genuinely fresh accumulation, correctly delayed by the same 2 cycles
-- as the data itself. This exact pattern (a valid signal pipelined in
-- lockstep with data) is precisely what AXI4-Stream's `tvalid` does —
-- Module 12 will feel very familiar once you've built this.
--
-- Stage 1 (given, complete) mirrors Example 2 exactly. Fill in Stage 2.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity mac_pipelined_valid is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 24
    );
    port (
        clk       : in  std_logic;
        clear     : in  std_logic;
        valid_in  : in  std_logic;
        a, b      : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        acc       : out std_logic_vector(ACC_WIDTH-1 downto 0);
        valid_out : out std_logic
    );
end entity mac_pipelined_valid;

architecture rtl of mac_pipelined_valid is
    signal a_s, b_s      : signed(DATA_WIDTH-1 downto 0);
    signal product_comb  : signed(2*DATA_WIDTH-1 downto 0);

    signal product_reg   : signed(2*DATA_WIDTH-1 downto 0) := (others => '0');
    signal valid_stage1  : std_logic := '0';

    signal acc_i         : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal valid_out_i   : std_logic := '0';
begin
    a_s <= signed(a);
    b_s <= signed(b);
    product_comb <= a_s * b_s;

    -- stage 1: given, complete — same shape as Example 2
    stage1: process (clk)
    begin
        if rising_edge(clk) then
            product_reg  <= product_comb;
            valid_stage1 <= valid_in;
        end if;
    end process stage1;

    -- TODO: stage 2. On rising_edge(clk):
    --   if clear = '1' then
    --       acc_i       <= (others => '0');
    --       valid_out_i <= '0';
    --   else
    --       if valid_stage1 = '1' then
    --           acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
    --       end if;
    --       valid_out_i <= valid_stage1;   -- ALWAYS propagate, regardless of its value —
    --                                       -- this is what makes valid_out a correctly
    --                                       -- pipelined (2-cycle-delayed) copy of valid_in.
    --   end if;


    acc <= std_logic_vector(acc_i);
    valid_out <= valid_out_i;
end architecture rtl;
