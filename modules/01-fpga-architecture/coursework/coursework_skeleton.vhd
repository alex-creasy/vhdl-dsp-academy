library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK - build a full adder out of nothing but look-up tables.
--
-- A one-bit full adder takes a, b and a carry-in, and produces a sum
-- and a carry-out. On an FPGA that is two LUTs: one holding the truth
-- table of the sum, one holding the truth table of the carry.
--
-- No gates. No adder. Two sixteen-bit constants and some routing --
-- which, on real silicon, is very nearly the whole story. (Real adders
-- use the dedicated carry chain instead, because it is far faster than
-- routing a carry through general LUTs. That is Section 1.4, and the
-- reason it exists.)
--
-- Your job is to work out the two INIT values. Not to write logic --
-- there is no logic left to write.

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

    -- TODO 1: the truth table for  sum = a XOR b XOR cin
    --
    -- Work out the 16-bit value where bit N is the output when the
    -- inputs, read as a binary number i(3)i(2)i(1)i(0), equal N. With
    -- a on i(0), b on i(1) and cin on i(2), that means:
    --
    --     bit 0  -> a=0 b=0 cin=0  -> sum = 0
    --     bit 1  -> a=1 b=0 cin=0  -> sum = 1
    --     bit 2  -> a=0 b=1 cin=0  -> sum = 1
    --     bit 3  -> a=1 b=1 cin=0  -> sum = 0
    --     ... and bits 8..15 repeat bits 0..7, because i(3) is ignored.
    --
    -- Write the value as a decimal natural.
    constant SUM_INIT  : natural := 38550;

    -- TODO 2: the truth table for  cout = majority(a, b, cin)
    -- i.e. 1 whenever two or more of the three inputs are 1.
    constant COUT_INIT : natural := 59624;
begin
    inputs <= '0' & cin & b & a;      -- i(3)='0', i(2)=cin, i(1)=b, i(0)=a

    lut_sum: entity work.lut4
        generic map (INIT => SUM_INIT)
        port map (i => inputs, o => sum);

    lut_cout: entity work.lut4
        generic map (INIT => COUT_INIT)
        port map (i => inputs, o => cout);
end architecture rtl;