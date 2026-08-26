-- ============================================================
-- REFERENCE SOLUTION - bit-reversed address generator
-- Try the exercise yourself first (coursework2_skeleton.vhd).
--
-- The reversal is a `for ... generate` and nothing else. It elaborates
-- to ADDR_BITS wires that cross over: no gates, no logic levels, no
-- entry in a timing report. "Reverse the bits" sounds like an operation
-- and is a routing decision.
--
-- That is the whole reason bit-reversed addressing is an acceptable
-- thing to build a core around. If it cost a barrel shifter nobody
-- would use decimation-in-time.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity bitrev_addr is
    generic (
        ADDR_BITS : integer := 3
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        en      : in  std_logic;
        idx_in  : in  std_logic_vector(ADDR_BITS-1 downto 0);
        idx_rev : out std_logic_vector(ADDR_BITS-1 downto 0);
        count   : out std_logic_vector(ADDR_BITS-1 downto 0);
        addr    : out std_logic_vector(ADDR_BITS-1 downto 0)
    );
end entity bitrev_addr;

architecture rtl of bitrev_addr is
    signal cnt : unsigned(ADDR_BITS-1 downto 0) := (others => '0');
begin

    -- Part 1: bit i in, bit (ADDR_BITS-1-i) out.
    rev_in: for i in 0 to ADDR_BITS-1 generate
        idx_rev(ADDR_BITS-1-i) <= idx_in(i);
    end generate;

    -- Part 2: an entirely ordinary counter. The cleverness is that it is
    -- ordinary - nothing here knows it is feeding an FFT.
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                cnt <= (others => '0');
            elsif en = '1' then
                cnt <= cnt + 1;     -- wraps at 2**ADDR_BITS on its own
            end if;
        end if;
    end process;

    count <= std_logic_vector(cnt);

    -- Part 3: the same crossing, on the counter's output.
    rev_cnt: for i in 0 to ADDR_BITS-1 generate
        addr(ADDR_BITS-1-i) <= cnt(i);
    end generate;

end architecture rtl;

-- Worth noticing what this means for a real core. The FFT's memory is
-- addressed by a normal counter that has been WIRED backwards -- so a
-- design can read in natural order and write in bit-reversed order (or
-- the reverse) purely by choosing which of two address buses to connect.
-- Decimation-in-time takes bit-reversed input and gives natural output;
-- decimation-in-frequency does the opposite. Cascade one of each and the
-- reordering cancels, which is why some pipelined cores appear to need
-- no reordering at all.
