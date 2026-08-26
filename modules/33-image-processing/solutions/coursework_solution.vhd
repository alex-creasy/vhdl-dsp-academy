library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- REFERENCE SOLUTION - a 3x3 window over a pixel stream.
--
-- Two line buffers are already instantiated for you, so three vertically
-- adjacent pixels are available every cycle: the one arriving, the one
-- from a row ago, and the one from two rows ago. What is missing is the
-- horizontal half -- three columns of history per row -- and the sum.
--
-- The shifting and the sum are what the skeleton leaves out.
--
-- The mental model worth holding: you never have the image. You have a
-- 3x3 window sliding over a stream, and nine registers is the entire
-- storage cost of the horizontal direction. The two line buffers are
-- the entire storage cost of the vertical one. A 4K frame needs the same
-- nine registers as a 6-pixel one.

entity conv3x3 is
    generic (
        DATA_WIDTH : integer := 8;
        IMG_WIDTH  : integer := 6
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        en      : in  std_logic;
        pix_in  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        -- Nine pixels of at most 255 sum to at most 2295, so the result
        -- needs four more bits than one pixel. Widths grow; this is
        -- Module 9's arithmetic, applied to a picture.
        sum_out : out std_logic_vector(DATA_WIDTH+3 downto 0)
    );
end entity conv3x3;

architecture rtl of conv3x3 is
    signal row1, row2 : std_logic_vector(DATA_WIDTH-1 downto 0);

    -- Tap balancing. Each row reaches the window through a different
    -- number of registers, and unless they are equalised the three rows
    -- are not vertically aligned -- the "window" becomes a diagonal
    -- stripe, which still produces plausible-looking numbers.
    --
    -- Counting registers from pix_in to the window:
    --      current row : 0  -> needs 2 added
    --      one row up  : W  -> needs 1 added (lb1's output register)
    --      two rows up : 2W + 1, because lb2 is fed from row1, which is
    --                    ALREADY registered -- so it needs none.
    --
    -- This is Module 10's pipeline balancing, in two dimensions.
    signal pix_d1, pix_d2 : std_logic_vector(DATA_WIDTH-1 downto 0) := (others => '0');
    signal row1_d         : std_logic_vector(DATA_WIDTH-1 downto 0) := (others => '0');

    -- Nine window registers. r0 is the row arriving now, r1 one row
    -- back, r2 two rows back. Index 0 is the newest column.
    type win_t is array (0 to 2) of std_logic_vector(DATA_WIDTH-1 downto 0);
    signal r0, r1, r2 : win_t := (others => (others => '0'));
begin
    -- Given: one row of delay, then a second row on top of it.
    lb1: entity work.line_buffer
        generic map (DATA_WIDTH => DATA_WIDTH, IMG_WIDTH => IMG_WIDTH)
        port map (clk => clk, reset => reset, en => en, d_in => pix_in, d_out => row1);

    lb2: entity work.line_buffer
        generic map (DATA_WIDTH => DATA_WIDTH, IMG_WIDTH => IMG_WIDTH)
        port map (clk => clk, reset => reset, en => en, d_in => row1, d_out => row2);

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                pix_d1 <= (others => '0');
                pix_d2 <= (others => '0');
                row1_d <= (others => '0');
                r0 <= (others => (others => '0'));
                r1 <= (others => (others => '0'));
                r2 <= (others => (others => '0'));
            elsif en = '1' then
                -- given: equalises the three tap paths
                pix_d1 <= pix_in;
                pix_d2 <= pix_d1;
                row1_d <= row1;
                r0(2) <= r0(1);  r0(1) <= r0(0);  r0(0) <= pix_d2;
                r1(2) <= r1(1);  r1(1) <= r1(0);  r1(0) <= row1_d;
                r2(2) <= r2(1);  r2(1) <= r2(0);  r2(0) <= row2;

            end if;
        end if;
    end process;

    -- Every term is resized to the full output width BEFORE being
    -- added, so no intermediate wraps. Adding 8-bit values and resizing
    -- afterwards is the version that produces a picture full of noise
    -- which looks almost right.
    sum_out <= std_logic_vector(
        resize(unsigned(r0(0)), DATA_WIDTH + 4) + resize(unsigned(r0(1)), DATA_WIDTH + 4) +
        resize(unsigned(r0(2)), DATA_WIDTH + 4) + resize(unsigned(r1(0)), DATA_WIDTH + 4) +
        resize(unsigned(r1(1)), DATA_WIDTH + 4) + resize(unsigned(r1(2)), DATA_WIDTH + 4) +
        resize(unsigned(r2(0)), DATA_WIDTH + 4) + resize(unsigned(r2(1)), DATA_WIDTH + 4) +
        resize(unsigned(r2(2)), DATA_WIDTH + 4));

end architecture rtl;
