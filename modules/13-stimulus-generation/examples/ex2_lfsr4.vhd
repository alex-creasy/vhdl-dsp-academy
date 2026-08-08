library ieee;
use ieee.std_logic_1164.all;

-- A Linear Feedback Shift Register: a shift register (Module 2's
-- familiar pattern) whose serial input is XOR feedback from specific
-- "tap" bit positions, rather than an external signal. With the right
-- tap positions, an N-bit LFSR cycles through all 2^N - 1 NONZERO states
-- exactly once before repeating - a simple, multiplier-free way to
-- generate pseudo-random-looking bits for testing.
--
-- Taps here are positions 4 and 1 (feedback = bit3 xor bit0, using
-- 0-indexed naming) - this is the standard maximal-length polynomial
-- x^4+x+1 for a 4-bit LFSR, verified here by direct simulation of the
-- recurrence rather than assumed from memory: seeding at "1000" produces
-- the sequence 8,12,14,15,7,11,5,10,13,6,3,9,4,2,1 before returning to 8
-- - all 15 nonzero 4-bit states, each visited exactly once.
--
-- CRITICAL GOTCHA: a plain XOR-feedback LFSR can NEVER escape the
-- all-zero state - XOR of all zeros is always zero, so it would lock up
-- forever. This is why the seed (and the reset value) must be nonzero.

entity lfsr4 is
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        lfsr_out : out std_logic_vector(3 downto 0)
    );
end entity lfsr4;

architecture rtl of lfsr4 is
    signal state    : std_logic_vector(3 downto 0) := "1000";  -- nonzero seed
    signal feedback : std_logic;
begin
    feedback <= state(3) xor state(0);  -- taps at positions 4 and 1 (x^4+x+1)

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= "1000";  -- reset to the SAME nonzero seed - never to "0000"
            else
                state <= feedback & state(3 downto 1);  -- shift right, feedback enters the MSB
            end if;
        end if;
    end process;

    lfsr_out <= state;
end architecture rtl;
