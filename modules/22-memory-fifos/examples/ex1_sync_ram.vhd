library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A synchronous RAM, written the way a synthesiser expects to see one.
--
-- The shape matters more than the contents. Tools infer block RAM by
-- PATTERN MATCHING: an array signal, indexed by a registered address,
-- read inside a clocked process. Move the read outside the process and
-- you get an asynchronous read, which no block RAM supports -- the
-- design still simulates identically and synthesis quietly builds it
-- out of flip-flops and LUTs instead, costing hundreds of times the
-- area. That is the single most expensive silent mistake in this file.
--
-- Read-first behaviour: when a write and a read hit the same address on
-- the same cycle, dout gets the OLD contents. Write-first (returning the
-- new data) is also a valid block RAM mode, but it is a different mode,
-- and which one you get depends on how you write the process.

entity sync_ram is
    generic (
        DATA_WIDTH : integer := 8;
        ADDR_WIDTH : integer := 4       -- 2**4 = 16 words
    );
    port (
        clk  : in  std_logic;
        we   : in  std_logic;
        addr : in  std_logic_vector(ADDR_WIDTH-1 downto 0);
        din  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        dout : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity sync_ram;

architecture rtl of sync_ram is
    type ram_t is array (0 to 2**ADDR_WIDTH - 1)
        of std_logic_vector(DATA_WIDTH-1 downto 0);
    signal ram : ram_t := (others => (others => '0'));
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if we = '1' then
                ram(to_integer(unsigned(addr))) <= din;
            end if;
            -- The read is INSIDE the clocked process, so dout is a
            -- register and the data arrives one cycle after the address.
            -- That latency is not an inefficiency to be optimised away;
            -- it is what block RAM is.
            dout <= ram(to_integer(unsigned(addr)));
        end if;
    end process;
end architecture rtl;
