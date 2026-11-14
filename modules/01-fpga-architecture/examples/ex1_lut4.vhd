library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A 4-input look-up table. This is not a model OF an FPGA's logic --
-- it is what the logic actually IS.
--
-- Every combinational function you will write in this course -- every
-- AND, every mux, every comparator, the whole of Module 3 -- ends up as
-- tables like this one. The synthesiser does not build gates. It works
-- out the truth table of whatever you wrote, splits it into chunks of
-- at most however many inputs a LUT has, and loads the answers into
-- configuration memory.
--
-- That is why an FPGA is programmable at all: the "program" is mostly
-- sixteen-bit constants like INIT, plus the routing that says which LUT
-- feeds which.
--
-- Bit order matters and is stated rather than assumed:
--     index = i(3)*8 + i(2)*4 + i(1)*2 + i(0)
-- so INIT bit 0 is the output when every input is 0, and INIT bit 15 is
-- the output when they are all 1.

entity lut4 is
    generic (
        -- 16 bits of truth table, as a plain integer so it can be
        -- computed by hand. 36856 = 0x8FF8 = (a AND b) OR (c XOR d).
        INIT : natural := 0
    );
    port (
        i : in  std_logic_vector(3 downto 0);
        o : out std_logic
    );
end entity lut4;

architecture rtl of lut4 is
    constant TABLE : unsigned(15 downto 0) := to_unsigned(INIT, 16);
begin
    -- One line. A four-input LUT is a 16-to-1 multiplexer whose data
    -- inputs are constants, and there is no more to it than that.
    o <= TABLE(to_integer(unsigned(i)));
end architecture rtl;
