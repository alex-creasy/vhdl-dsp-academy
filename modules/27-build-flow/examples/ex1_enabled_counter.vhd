library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- A counter with a clock ENABLE, which is how you make something happen
-- slowly on an FPGA.
--
-- The instinct from schematics is to divide the clock and feed the slow
-- one to the counter. Do not. A divided clock produced in fabric is a
-- signal that happens to toggle: it does not travel on the dedicated
-- low-skew clock network, the timing tool does not know it is a clock
-- unless told, and every register on it becomes a separate clock domain
-- with all of Module 11's problems attached.
--
-- The FPGA answer is one clock everywhere and an ENABLE that is high for
-- one cycle in N. Every flip-flop already has an enable input -- it
-- costs nothing -- and the whole design stays in a single, analysable
-- clock domain.
--
-- This simulates identically either way, which is exactly why it has to
-- be taught rather than discovered.

entity enabled_counter is
    generic (
        WIDTH : integer := 8
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        en    : in  std_logic;                              -- one cycle in N
        count : out std_logic_vector(WIDTH-1 downto 0)
    );
end entity enabled_counter;

architecture rtl of enabled_counter is
    signal cnt : unsigned(WIDTH-1 downto 0) := (others => '0');
begin
    count <= std_logic_vector(cnt);

    process (clk)
    begin
        -- Note what is NOT here: no `if en = '1'` around rising_edge, and
        -- no clock expression other than clk. The enable is ordinary
        -- logic inside an ordinary clocked process.
        if rising_edge(clk) then
            if reset = '1' then
                cnt <= (others => '0');
            elsif en = '1' then
                cnt <= cnt + 1;
            end if;
        end if;
    end process;
end architecture rtl;
