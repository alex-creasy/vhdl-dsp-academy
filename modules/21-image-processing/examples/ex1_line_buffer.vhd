library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A line buffer: one image row of delay, and the reason 2D filtering on
-- a stream is possible at all.
--
-- A 3x3 filter needs three vertically adjacent pixels at once. Pixels
-- arrive one at a time in raster order, so the pixel directly above the
-- current one arrived IMG_WIDTH cycles ago and the one above that
-- arrived 2*IMG_WIDTH cycles ago. Storing the whole frame to get at
-- them would need megabytes and add a frame of latency. Storing two
-- ROWS needs a couple of hundred bytes and adds two rows of latency.
--
-- That is the entire trick, and it is why image processing on an FPGA
-- looks nothing like image processing on a CPU: you never have the
-- picture, only a moving window over it.
--
-- Note what makes this work: the read happens BEFORE the write to the
-- same address, so d_out is the value from one full row ago rather than
-- the one going in now. That is Module 22's read-first behaviour, load
-- bearing rather than incidental.

entity line_buffer is
    generic (
        DATA_WIDTH : integer := 8;
        IMG_WIDTH  : integer := 6
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        en    : in  std_logic;
        d_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        d_out : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity line_buffer;

architecture rtl of line_buffer is
    type row_t is array (0 to IMG_WIDTH-1) of std_logic_vector(DATA_WIDTH-1 downto 0);
    signal row  : row_t := (others => (others => '0'));
    signal addr : integer range 0 to IMG_WIDTH-1 := 0;
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                addr  <= 0;
                d_out <= (others => '0');
            elsif en = '1' then
                d_out <= row(addr);        -- read first: one row ago
                row(addr) <= d_in;         -- then overwrite
                if addr = IMG_WIDTH-1 then
                    addr <= 0;
                else
                    addr <= addr + 1;
                end if;
            end if;
        end if;
    end process;
end architecture rtl;
