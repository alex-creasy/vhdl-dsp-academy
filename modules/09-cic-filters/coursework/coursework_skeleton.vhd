-- ============================================================
-- COURSEWORK: Single-Stage CIC Decimator (R=4)
-- Module 09 — CIC Filters
--
-- Combines Example 1's integrator and Example 2's comb into a complete,
-- minimal CIC decimator: ONE integrator (runs every cycle, at the input
-- rate) -> keep only every R'th sample (decimate) -> ONE comb stage
-- (runs only on the kept samples, at the decimated rate).
--
-- USEFUL FACT: a single-stage (N=1) CIC decimator is mathematically
-- identical to a simple R-point "boxcar" sum — each output equals the
-- sum of the R input samples since the last output. Worth using to
-- sanity-check your own understanding: with R=4 and inputs 1,2,3,4 then
-- 5,6,7,8, the two outputs should just be 1+2+3+4=10 and 5+6+7+8=26.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cic_decimator is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 16;
        R          : integer := 4  -- decimation ratio: keep 1 out of every R samples
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        x_in      : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out     : out std_logic_vector(ACC_WIDTH-1 downto 0);
        valid_out : out std_logic  -- high for one cycle whenever y_out is a fresh decimated sample
    );
end entity cic_decimator;

architecture rtl of cic_decimator is
    signal x_s         : signed(DATA_WIDTH-1 downto 0);
    signal integrator  : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal decim_count : integer range 0 to R-1 := 0;
    signal comb_prev   : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal y_reg        : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal valid_reg    : std_logic := '0';
begin
    x_s <= signed(x_in);

    process (clk)
        -- a VARIABLE here (Module 2/4's function-vs-procedure lesson, applied
        -- again): computing the new integrator value as a variable lets you
        -- both schedule the signal update AND immediately use the same new
        -- value elsewhere in this same process execution — a signal alone
        -- wouldn't let you do that (it wouldn't reflect the new value until
        -- the process next suspends).
        variable new_integrator : signed(ACC_WIDTH-1 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                integrator  <= (others => '0');
                decim_count <= 0;
                comb_prev   <= (others => '0');
                y_reg       <= (others => '0');
                valid_reg   <= '0';
            else
                -- TODO:
                -- 1) compute new_integrator := integrator + resize(x_s, ACC_WIDTH)
                -- 2) schedule integrator <= new_integrator
                -- 3) if decim_count = R-1 (this is the R'th sample of the group):
                --      decim_count <= 0
                --      y_reg <= new_integrator - comb_prev     (the comb operation)
                --      comb_prev <= new_integrator
                --      valid_reg <= '1'
                --    else:
                --      decim_count <= decim_count + 1
                --      valid_reg <= '0'

            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
    valid_out <= valid_reg;
end architecture rtl;
