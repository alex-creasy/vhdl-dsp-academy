library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- An 8:1 serialiser, and the half of a high-speed link you can actually
-- write in portable VHDL.
--
-- Real gigabit transmitters use hard primitives -- OSERDES on Xilinx,
-- ODDR for a clock-forwarding output -- because at those rates the
-- shifting happens in dedicated silicon next to the pad, at a clock the
-- fabric cannot reach. Those primitives are device-specific, need vendor
-- libraries to simulate, and pin the design to one part.
--
-- What is NOT device-specific is everything they are wired to: framing
-- words, choosing a bit order, marking the start of a word, and (in the
-- coursework) finding word boundaries again at the far end. That logic
-- is where the bugs live, and it is ordinary RTL.
--
-- LSB-first here, and stated rather than assumed: bit order is a
-- protocol decision that both ends must agree on, and getting it wrong
-- produces a receiver that locks perfectly and delivers bit-reversed
-- bytes -- which looks like corruption rather than a convention
-- mismatch.

entity serialiser is
    generic (
        WORD_WIDTH : integer := 8
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        load    : in  std_logic;                                   -- take a new word
        d_in    : in  std_logic_vector(WORD_WIDTH-1 downto 0);
        ready   : out std_logic;                                   -- can accept a load
        s_out   : out std_logic;                                   -- serial bit
        sof     : out std_logic                                    -- start of word
    );
end entity serialiser;

architecture rtl of serialiser is
    signal sr    : std_logic_vector(WORD_WIDTH-1 downto 0) := (others => '0');
    signal count : integer range 0 to WORD_WIDTH := 0;
begin
    -- Ready only between words. A load while shifting would corrupt the
    -- word in flight, and silently: the receiver still sees eight bits.
    ready <= '1' when count = 0 else '0';

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                sr    <= (others => '0');
                count <= 0;
                s_out <= '0';
                sof   <= '0';
            else
                if count = 0 then
                    if load = '1' then
                        -- Emit bit 0 immediately and hold the rest.
                        s_out <= d_in(0);
                        sof   <= '1';
                        sr    <= '0' & d_in(WORD_WIDTH-1 downto 1);
                        count <= WORD_WIDTH - 1;
                    else
                        s_out <= '0';
                        sof   <= '0';
                    end if;
                else
                    s_out <= sr(0);
                    sof   <= '0';
                    sr    <= '0' & sr(WORD_WIDTH-1 downto 1);
                    count <= count - 1;
                end if;
            end if;
        end if;
    end process;
end architecture rtl;
