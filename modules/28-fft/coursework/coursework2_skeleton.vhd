-- ============================================================
-- COURSEWORK 2 - a bit-reversed address generator
--
-- An FFT reads its input in bit-reversed order: for N=8 that is
-- 0, 4, 2, 6, 1, 5, 3, 7. Not a convention -- it falls out of splitting
-- the samples by parity over and over, as the recursion diagram in the
-- theory tab shows.
--
-- In software this is a fiddly loop. In hardware it is the cheapest
-- thing in the entire design, and working out WHY is the exercise.
--
-- THE TWO PARTS
-- -------------
--  1. A combinational reverser: given an index, produce its reverse.
--     Think about what "reverse the bits of a bus" costs in gates before
--     you write it. The answer is surprising the first time.
--
--  2. A counter whose output is reversed. Reset, then one address per
--     clock, and the sequence should be the bit-reversed order above.
--
-- WHY BOTH: part 1 is the idea, part 2 is the thing you actually build.
-- A real FFT core doesn't reverse an index it was handed; it counts
-- normally and reads the counter backwards.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity bitrev_addr is
    generic (
        ADDR_BITS : integer := 3      -- log2(N); 3 bits => an 8-point FFT
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        en      : in  std_logic;

        -- Part 1: pure combinational, no clock involved.
        idx_in  : in  std_logic_vector(ADDR_BITS-1 downto 0);
        idx_rev : out std_logic_vector(ADDR_BITS-1 downto 0);

        -- Part 2: the counter, and the same counter reversed.
        count   : out std_logic_vector(ADDR_BITS-1 downto 0);
        addr    : out std_logic_vector(ADDR_BITS-1 downto 0)
    );
end entity bitrev_addr;

architecture rtl of bitrev_addr is
    signal cnt : unsigned(ADDR_BITS-1 downto 0) := (others => '0');
begin

    -- ---------------------------------------------------------------
    -- TODO 1: reverse idx_in into idx_rev.
    --
    -- Bit i of the input becomes bit (ADDR_BITS-1-i) of the output. A
    -- `for ... generate` is the natural way to say that, and it is worth
    -- noticing what it elaborates to: ADDR_BITS wires, crossing over.
    -- No gates. No logic levels. No delay worth reporting.
    --
    -- That is the point of the exercise. "Reverse the bits" sounds like
    -- an operation and is a routing decision.
    -- ---------------------------------------------------------------
    idx_rev <= (others => '0');


    -- ---------------------------------------------------------------
    -- TODO 2: an ordinary up-counter in `cnt`.
    --
    --   reset  -> back to 0
    --   en='1' -> advance, wrapping naturally at 2**ADDR_BITS
    --   en='0' -> hold
    --
    -- Nothing clever here; the cleverness is that this counter is
    -- ordinary and the address is not.
    -- ---------------------------------------------------------------
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                cnt <= (others => '0');
            else
                null;  -- TODO
            end if;
        end if;
    end process;

    count <= std_logic_vector(cnt);

    -- ---------------------------------------------------------------
    -- TODO 3: drive `addr` from `cnt`, reversed.
    --
    -- Same transformation as TODO 1. If you find yourself writing it out
    -- twice, that is a hint: it could be a second instance of one
    -- reversing structure, which is what you would do in a real design.
    -- ---------------------------------------------------------------
    addr <= (others => '0');

end architecture rtl;
