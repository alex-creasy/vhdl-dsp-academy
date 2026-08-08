library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK - sum every four samples, with back-pressure on both sides.
--
-- This is the smallest design that forces you to control a datapath
-- rather than just build one. Two independent handshakes, and neither
-- end can be assumed cooperative: the producer may not have data when
-- you want it, and the consumer may not take your result when you have
-- one. Your controller has to be correct for every combination.
--
-- Two rules that are easy to state and easy to break:
--
--   * Only claim in_ready when you can genuinely take a sample THIS
--     cycle. Claiming it while busy silently drops data -- the producer
--     saw a handshake and moved on.
--   * Once out_valid goes high it must STAY high, with out_data
--     unchanged, until out_ready is seen. A valid that is withdrawn
--     because you got bored is the single most common streaming bug,
--     and it corrupts data in whoever is downstream, not in you.
--
-- Your job is the clocked process.

entity sum4 is
    generic (
        DATA_WIDTH : integer := 8
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        in_valid  : in  std_logic;
        in_ready  : out std_logic;
        in_data   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        out_valid : out std_logic;
        out_ready : in  std_logic;
        -- Four 8-bit values sum to at most 4*255, which needs 10 bits.
        out_data  : out std_logic_vector(DATA_WIDTH+1 downto 0)
    );
end entity sum4;

architecture rtl of sum4 is
    type state_t is (COLLECT, EMIT);
    signal state : state_t := COLLECT;

    signal acc   : unsigned(DATA_WIDTH+1 downto 0) := (others => '0');
    signal n     : integer range 0 to 4 := 0;
    signal res   : unsigned(DATA_WIDTH+1 downto 0) := (others => '0');
    signal ovld  : std_logic := '0';
begin
    -- Given: we can only accept while collecting.
    in_ready  <= '1' when state = COLLECT else '0';
    out_valid <= ovld;
    out_data  <= std_logic_vector(res);

    process (clk)
        -- Given, because the TODO below needs it: a variable holding the
        -- running total, usable immediately in the same execution.
        variable total : unsigned(DATA_WIDTH+1 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= COLLECT;
                acc   <= (others => '0');
                n     <= 0;
                res   <= (others => '0');
                ovld  <= '0';
            else
                case state is

                    when COLLECT =>
                        -- TODO:
                        -- A sample transfers only when in_valid = '1'
                        -- (in_ready is already '1' in this state).
                        --   * add it to acc, and count it
                        --   * when the fourth one arrives, latch the
                        --     total into res, raise ovld, clear acc and
                        --     the counter, and move to EMIT
                        --
                        -- Careful: acc is a SIGNAL, so `acc + in_data`
                        -- reads the value from the start of this clock
                        -- edge. On the fourth sample you need the total
                        -- INCLUDING that sample -- Module 2's lesson
                        -- again, and a variable is the clean way out.

                    when EMIT =>
                        -- TODO:
                        -- Hold ovld and res steady until out_ready = '1'
                        -- is seen at a clock edge. Only then drop ovld
                        -- and return to COLLECT.

                end case;
            end if;
        end if;
    end process;
end architecture rtl;
