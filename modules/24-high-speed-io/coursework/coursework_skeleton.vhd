library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK - word alignment from a raw serial stream.
--
-- The receiver's real problem is not recovering bits. It is that bits
-- arrive with no punctuation. A serial link delivers ...1011001110...
-- and nothing in it says where one byte ends and the next begins. Guess
-- wrong by a single bit and every byte you produce is a blend of two
-- real ones -- valid-looking data, entirely wrong, and no parity or
-- checksum on the WORD level will tell you why.
--
-- The standard answer is a comma: a bit pattern the transmitter sends
-- that cannot appear anywhere else in the encoded stream, including
-- across a word boundary. The receiver shifts bits in continuously and
-- watches for it. When it matches, the boundary is known -- and it stays
-- known until something breaks, which is why alignment is a state you
-- ENTER rather than a thing you check every word.
--
-- Your job is the clocked process.

entity word_aligner is
    generic (
        WORD_WIDTH : integer := 8;
        -- 0xBC. In 8b/10b this is K28.5, the canonical comma; here it is
        -- just an agreed pattern.
        COMMA      : integer := 188
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        s_in    : in  std_logic;                                  -- one bit per clock
        aligned : out std_logic;                                  -- boundary known
        d_out   : out std_logic_vector(WORD_WIDTH-1 downto 0);
        valid   : out std_logic                                   -- d_out is a word
    );
end entity word_aligner;

architecture rtl of word_aligner is
    -- Bits arrive LSB first, so each new bit enters at the TOP and the
    -- register shifts right. After WORD_WIDTH bits the register holds
    -- the original word the right way round.
    signal sr      : std_logic_vector(WORD_WIDTH-1 downto 0) := (others => '0');
    signal locked  : std_logic := '0';
    signal cnt     : integer range 0 to WORD_WIDTH := 0;
    signal d_reg   : std_logic_vector(WORD_WIDTH-1 downto 0) := (others => '0');
    signal v_reg   : std_logic := '0';

    constant COMMA_SLV : std_logic_vector(WORD_WIDTH-1 downto 0) :=
        std_logic_vector(to_unsigned(COMMA, WORD_WIDTH));
begin
    aligned <= locked;
    d_out   <= d_reg;
    valid   <= v_reg;

    process (clk)
        -- A variable, because the comma test has to see the register
        -- INCLUDING the bit arriving on this edge. Reading the signal
        -- would test the previous seven bits plus a stale one, and lock
        -- one bit late -- which produces perfectly steady, permanently
        -- wrong bytes.
        variable sr_next : std_logic_vector(WORD_WIDTH-1 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                sr     <= (others => '0');
                locked <= '0';
                cnt    <= 0;
                d_reg  <= (others => '0');
                v_reg  <= '0';
            else
                sr_next := s_in & sr(WORD_WIDTH-1 downto 1);
                sr <= sr_next;

                -- TODO:
                -- 1) default v_reg to '0' -- valid is a one-cycle strobe,
                --    not a level you leave high
                --
                -- 2) if NOT locked: compare sr_next with COMMA_SLV. On a
                --    match, set locked, and reset cnt to 0. Do NOT emit
                --    the comma itself as data.
                --
                -- 3) if locked: count bits. Every WORD_WIDTH-th bit,
                --    latch sr_next into d_reg and pulse v_reg, then
                --    restart the count.

            end if;
        end if;
    end process;
end architecture rtl;
