library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- REFERENCE SOLUTION — a full adder built from two look-up tables.
--
-- A one-bit full adder takes a, b and a carry-in, and produces a sum
-- and a carry-out. On an FPGA that is two LUTs: one holding the truth
-- table of the sum, one holding the truth table of the carry.
--
-- No gates. No adder. Two sixteen-bit constants and some routing --
-- which, on real silicon, is very nearly the whole story. (Real adders
-- use the dedicated carry chain instead, because it is far faster than
-- routing a carry through general LUTs. That is Section 26.4, and the
-- reason it exists.)
--
-- The two INIT values are the whole design. There is no logic.

entity full_adder_lut is
    port (
        a    : in  std_logic;
        b    : in  std_logic;
        cin  : in  std_logic;
        sum  : out std_logic;
        cout : out std_logic
    );
end entity full_adder_lut;

architecture rtl of full_adder_lut is
    -- Given: both LUTs see the same three inputs on i(0), i(1), i(2).
    -- i(3) is unused, which is entirely normal -- a 4-input LUT used for
    -- a 3-input function simply has a truth table that ignores one bit,
    -- and the tools do this constantly.
    signal inputs : std_logic_vector(3 downto 0);

    -- sum = a XOR b XOR cin. Bits 8..15 repeat 0..7 because i(3) is
    -- ignored, which is why the top and bottom bytes are identical:
    -- 0x9696.
    constant SUM_INIT  : natural := 38550;   -- 0x9696

    -- cout = majority(a, b, cin). Again the top byte repeats the
    -- bottom: 0xE8E8.
    constant COUT_INIT : natural := 59624;   -- 0xE8E8
begin
    inputs <= '0' & cin & b & a;      -- i(3)='0', i(2)=cin, i(1)=b, i(0)=a

    lut_sum: entity work.lut4
        generic map (INIT => SUM_INIT)
        port map (i => inputs, o => sum);

    lut_cout: entity work.lut4
        generic map (INIT => COUT_INIT)
        port map (i => inputs, o => cout);
end architecture rtl;
