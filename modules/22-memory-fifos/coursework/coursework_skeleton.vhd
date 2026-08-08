library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK — a synchronous FIFO.
--
-- The interesting part is not the storage. It is telling FULL from
-- EMPTY. Both conditions have the read and write pointers at the same
-- place, so the pointers alone cannot distinguish "nothing in here" from
-- "nothing more fits". Every FIFO has to break that tie somehow; this
-- one carries an explicit count, which is the easiest version to reason
-- about and the easiest to get subtly wrong.
--
-- Your job is the clocked process. Everything else is given.

entity fifo is
    generic (
        DATA_WIDTH : integer := 8;
        DEPTH_LOG2 : integer := 3       -- 2**3 = 8 entries
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        wr_en : in  std_logic;
        din   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        rd_en : in  std_logic;
        dout  : out std_logic_vector(DATA_WIDTH-1 downto 0);
        full  : out std_logic;
        empty : out std_logic;
        -- One bit wider than a pointer: a depth-8 FIFO holds 0..8
        -- items, which is nine values and does not fit in three bits.
        count : out std_logic_vector(DEPTH_LOG2 downto 0)
    );
end entity fifo;

architecture rtl of fifo is
    constant DEPTH : integer := 2**DEPTH_LOG2;
    type mem_t is array (0 to DEPTH-1) of std_logic_vector(DATA_WIDTH-1 downto 0);
    signal mem : mem_t := (others => (others => '0'));

    signal wr_ptr : unsigned(DEPTH_LOG2-1 downto 0) := (others => '0');
    signal rd_ptr : unsigned(DEPTH_LOG2-1 downto 0) := (others => '0');
    signal cnt    : unsigned(DEPTH_LOG2 downto 0)   := (others => '0');
    signal dout_r : std_logic_vector(DATA_WIDTH-1 downto 0) := (others => '0');
begin
    -- Given: the flags are derived from the count, not from the pointers.
    full  <= '1' when cnt = DEPTH else '0';
    empty <= '1' when cnt = 0 else '0';
    count <= std_logic_vector(cnt);
    dout  <= dout_r;

    process (clk)
        -- Variables, so a write and a read decided this cycle can both
        -- be used further down the same process execution -- Module 2's
        -- signal-versus-variable lesson, doing real work again.
        variable do_wr : boolean;
        variable do_rd : boolean;
    begin
        if rising_edge(clk) then
            if reset = '1' then
                wr_ptr <= (others => '0');
                rd_ptr <= (others => '0');
                cnt    <= (others => '0');
                dout_r <= (others => '0');
            else
                -- TODO:
                -- 1) do_wr := true when wr_en = '1' AND the FIFO is not full
                --    do_rd := true when rd_en = '1' AND the FIFO is not empty
                --    (a write to a full FIFO must be DROPPED, not wrapped
                --     around on top of unread data)
                --
                -- 2) if do_wr: store din at mem(to_integer(wr_ptr)) and
                --    advance wr_ptr by 1 (it wraps on its own -- that is
                --    what an unsigned of exactly DEPTH_LOG2 bits is for)
                --
                -- 3) if do_rd: dout_r <= mem(to_integer(rd_ptr)) and
                --    advance rd_ptr by 1
                --
                -- 4) update cnt:
                --      write without read  -> cnt + 1
                --      read without write  -> cnt - 1
                --      both, or neither    -> unchanged
                --    Doing this as two separate if-statements (+1 here,
                --    -1 there) is the classic bug: on a simultaneous
                --    read and write the second assignment wins and the
                --    count drifts by one every time it happens.

            end if;
        end if;
    end process;
end architecture rtl;
