library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Module 11's FIR filter used ONE multiplier PER TAP (parallel, via
-- generate) - fast (one result every cycle) but expensive in resources
-- for a high tap count. The alternative: ONE multiplier, reused across
-- all taps by feeding it a different (data, coefficient) pair each
-- cycle via a multiplexer. Slower (many cycles per result), but far
-- cheaper. This example isolates just that resource-sharing idea - a
-- 2-way mux feeding a single multiplier - before the coursework wires
-- it up to a real FSM-controlled 3-tap filter.

entity shared_multiplier is
    port (
        sel     : in  std_logic;  -- selects which (data, coefficient) pair feeds the multiplier
        a0, a1  : in  std_logic_vector(7 downto 0);
        b0, b1  : in  std_logic_vector(7 downto 0);
        product : out std_logic_vector(15 downto 0)
    );
end entity shared_multiplier;

architecture rtl of shared_multiplier is
    signal mux_a, mux_b : signed(7 downto 0);
begin
    mux_a <= signed(a0) when sel = '0' else signed(a1);
    mux_b <= signed(b0) when sel = '0' else signed(b1);

    product <= std_logic_vector(mux_a * mux_b);  -- THE single, shared multiplier
end architecture rtl;
