library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use ieee.math_real.all;

-- A sine lookup table, COMPUTED rather than typed.
--
-- Module 24's DDS needs a table of sine values. You could paste 64
-- numbers into an array and hope none of them has a typo. Instead, a
-- pure function fills the table during elaboration -- before simulation
-- starts and before synthesis maps anything -- so the numbers come from
-- the same formula every time and changing the depth changes them all.
--
-- ieee.math_real is available at elaboration time to both simulators and
-- to Vivado synthesis for CONSTANT folding. It is not synthesisable as
-- runtime logic: sin() cannot become a circuit. The distinction between
-- "evaluated once while building" and "evaluated every clock" is the
-- whole point of this example, and it is a distinction VHDL makes
-- without ever announcing it.

entity sine_rom is
    generic (
        ADDR_WIDTH : integer := 6;      -- 64 entries = one full period
        DATA_WIDTH : integer := 8       -- signed, so +/-127
    );
    port (
        clk  : in  std_logic;
        addr : in  std_logic_vector(ADDR_WIDTH-1 downto 0);
        data : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity sine_rom;

architecture rtl of sine_rom is
    constant DEPTH : integer := 2**ADDR_WIDTH;
    type rom_t is array (0 to DEPTH-1) of std_logic_vector(DATA_WIDTH-1 downto 0);

    -- Scale by 2**(DATA_WIDTH-1)-1, not 2**(DATA_WIDTH-1). Two's
    -- complement reaches -128 but only +127, so scaling by 128 would
    -- clip every positive peak while leaving the negatives intact --
    -- a table with a small DC offset built into it.
    function build_sine return rom_t is
        variable r : rom_t;
        variable v : integer;
    begin
        for i in 0 to DEPTH-1 loop
            v := integer(round(real(2**(DATA_WIDTH-1) - 1) *
                               sin(2.0 * MATH_PI * real(i) / real(DEPTH))));
            r(i) := std_logic_vector(to_signed(v, DATA_WIDTH));
        end loop;
        return r;
    end function;

    constant ROM : rom_t := build_sine;
begin
    process (clk)
    begin
        if rising_edge(clk) then
            -- Registered read again: same one-cycle latency as ex1, and
            -- the same reason. A ROM is a RAM whose write port nobody
            -- wired up.
            data <= ROM(to_integer(unsigned(addr)));
        end if;
    end process;
end architecture rtl;
