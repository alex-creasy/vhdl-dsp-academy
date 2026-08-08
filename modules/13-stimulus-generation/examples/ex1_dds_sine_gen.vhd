library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Direct Digital Synthesis (DDS): the standard hardware technique for
-- generating a sine wave. A free-running "phase accumulator" (just
-- another counter, exactly Module 2/8's pattern) increments every cycle
-- by phase_inc and wraps around - its top bits index a precomputed sine
-- lookup table (ROM). Frequency is controlled purely by phase_inc: a
-- bigger increment wraps around faster, producing a higher frequency,
-- with no change to the hardware itself.
--
-- This 16-entry table is small and hardcoded here purely to keep this a
-- clean teaching example - real DDS cores typically use much larger
-- tables (or exploit sine's quarter-wave symmetry to store just 1/4 of a
-- cycle) for finer frequency/amplitude resolution.
--
-- Note the direct connection to Module 10: CORDIC is essentially an
-- ALTERNATIVE way to get sin/cos values, computed iteratively rather than
-- looked up - the two techniques solve the same problem with a different
-- hardware/precision/resource trade-off.

entity dds_sine_gen is
    generic (
        PHASE_WIDTH : integer := 8  -- phase accumulator width; top 4 bits index the 16-entry table
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        phase_inc : in  std_logic_vector(PHASE_WIDTH-1 downto 0);  -- controls output frequency
        sine_out  : out std_logic_vector(7 downto 0)                -- signed, amplitude scaled to +-100
    );
end entity dds_sine_gen;

architecture rtl of dds_sine_gen is
    signal phase_acc : unsigned(PHASE_WIDTH-1 downto 0) := (others => '0');

    type lut_t is array (0 to 15) of signed(7 downto 0);
    -- sin(0), sin(22.5deg), sin(45deg), ... sin(337.5deg), scaled by 100 and rounded
    constant SINE_LUT : lut_t := (
        to_signed(0, 8),  to_signed(38, 8),  to_signed(71, 8),  to_signed(92, 8),
        to_signed(100, 8), to_signed(92, 8), to_signed(71, 8),  to_signed(38, 8),
        to_signed(0, 8),  to_signed(-38, 8), to_signed(-71, 8), to_signed(-92, 8),
        to_signed(-100, 8), to_signed(-92, 8), to_signed(-71, 8), to_signed(-38, 8)
    );
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                phase_acc <= (others => '0');
            else
                phase_acc <= phase_acc + unsigned(phase_inc);
            end if;
        end if;
    end process;

    -- top 4 bits of the phase accumulator select which of the 16 table entries to output
    sine_out <= std_logic_vector(SINE_LUT(to_integer(phase_acc(PHASE_WIDTH-1 downto PHASE_WIDTH-4))));
end architecture rtl;
