-- ============================================================
-- COURSEWORK: 3-Stage CORDIC Cascade
-- Module 14 - CORDIC & FFT Concepts
--
-- Extends Example 2's 2-stage cascade with a third stage (SHIFT=2,
-- rotating by an additional arctan(0.25) = 14.036 degrees). Same
-- component-instantiation pattern as Example 2 - just one more stage,
-- with the width growing again to match (9 -> 10 -> 11 bits).
--
-- WORTH KNOWING: unlike Examples 1 and 2 (which happened to divide
-- evenly with zero rounding error), THIS stage's shift-by-2 does NOT
-- divide evenly (150 >> 2 loses a remainder) - so the result will be
-- close to, but not exactly matching, the "ideal" continuous-math
-- prediction. That's the same truncation bias from Module 9, now
-- showing up in a trigonometric context - not a bug, an expected
-- consequence of fixed-point CORDIC.
--
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cordic_3stage is
    port (
        clk   : in  std_logic;
        d     : in  std_logic;
        x_in  : in  std_logic_vector(7 downto 0);
        y_in  : in  std_logic_vector(7 downto 0);
        x_out : out std_logic_vector(10 downto 0);
        y_out : out std_logic_vector(10 downto 0)
    );
end entity cordic_3stage;

architecture rtl of cordic_3stage is
    component cordic_stage is
        generic (
            WIDTH : integer := 8;
            SHIFT : integer := 0
        );
        port (
            clk   : in  std_logic;
            d     : in  std_logic;
            x_in  : in  std_logic_vector(WIDTH-1 downto 0);
            y_in  : in  std_logic_vector(WIDTH-1 downto 0);
            x_out : out std_logic_vector(WIDTH downto 0);
            y_out : out std_logic_vector(WIDTH downto 0)
        );
    end component;

    signal x1, y1 : std_logic_vector(8 downto 0);   -- stage 0's output (9 bits)
    signal x2, y2 : std_logic_vector(9 downto 0);   -- stage 1's output (10 bits)
begin

    -- TODO: instantiate three cordic_stage components in sequence:
    --   stage0: WIDTH=>8, SHIFT=>0, inputs x_in/y_in,  outputs x1/y1
    --   stage1: WIDTH=>9, SHIFT=>1, inputs x1/y1,      outputs x2/y2
    --   stage2: WIDTH=>10, SHIFT=>2, inputs x2/y2,     outputs x_out/y_out
    -- (same pattern as Example 2's stage0/stage1 - just one more, chained on)


end architecture rtl;
