library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- REFERENCE SOLUTION - a synchronous FIFO.
--
-- The interesting part is not the storage. It is telling FULL from
-- EMPTY. Both conditions have the read and write pointers at the same
-- place, so the pointers alone cannot distinguish "nothing in here" from
-- "nothing more fits". Every FIFO has to break that tie somehow; this
-- one carries an explicit count, which is the easiest version to reason
-- about and the easiest to get subtly wrong.
--
-- The clocked process below is the part the skeleton leaves out.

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
                do_wr := (wr_en = '1') and (cnt /= DEPTH);
                do_rd := (rd_en = '1') and (cnt /= 0);

                if do_wr then
                    mem(to_integer(wr_ptr)) <= din;
                    wr_ptr <= wr_ptr + 1;
                end if;

                if do_rd then
                    dout_r <= mem(to_integer(rd_ptr));
                    rd_ptr <= rd_ptr + 1;
                end if;

                -- One decision, not two. A simultaneous read and write
                -- leaves the occupancy unchanged, and expressing that as
                -- a single if/elsif makes it impossible to write the
                -- version where both branches fire.
                if do_wr and not do_rd then
                    cnt <= cnt + 1;
                elsif do_rd and not do_wr then
                    cnt <= cnt - 1;
                end if;

            end if;
        end if;
    end process;
end architecture rtl;
