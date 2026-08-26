library ieee;
use ieee.std_logic_1164.all;

-- A GENERAL-PURPOSE I/O PORT: each pin can be independently configured as
-- an output (driving data_out onto the physical pin) or an input (reading
-- the physical pin back, synchronized into this clock domain).
--
-- THE TRI-STATE TRICK: `pin(i) <= data_out(i) when dir(i)='1' else 'Z';`
-- drives the pin only when configured as an output; otherwise it releases
-- the line to 'Z' (high-impedance) so something external can drive it
-- without contention. `std_logic` is a RESOLVED type - VHDL knows how to
-- combine a 'Z' from this entity with a real driven value from outside
-- into one sensible result, which is exactly what makes a shared,
-- bidirectional `inout` pin possible at all.
--
-- THE SYNCHRONIZER: whatever is actually on the pin (this entity's own
-- output, or an external signal) came from outside this clock domain as
-- far as this entity is concerned, so it goes through the exact same
-- double-flop synchronizer Module 22 introduced, before the rest of the
-- design is allowed to look at it. Two clock cycles of latency, in
-- exchange for correctness.

entity gpio_port is
    generic (
        WIDTH : integer := 4
    );
    port (
        clk          : in    std_logic;
        reset        : in    std_logic;
        dir          : in    std_logic_vector(WIDTH-1 downto 0);  -- 1=output, 0=input
        data_out     : in    std_logic_vector(WIDTH-1 downto 0);  -- drive value when output
        data_in_sync : out   std_logic_vector(WIDTH-1 downto 0);  -- synchronized pin read-back
        pin          : inout std_logic_vector(WIDTH-1 downto 0)
    );
end entity gpio_port;

architecture rtl of gpio_port is
    signal sync1 : std_logic_vector(WIDTH-1 downto 0) := (others => '0');
    signal sync2 : std_logic_vector(WIDTH-1 downto 0) := (others => '0');
begin
    gen_tristate: for i in 0 to WIDTH-1 generate
        pin(i) <= data_out(i) when dir(i) = '1' else 'Z';
    end generate gen_tristate;

    sync_proc: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                sync1 <= (others => '0');
                sync2 <= (others => '0');
            else
                sync1 <= pin;    -- stage 1: may be metastable if pin just changed
                sync2 <= sync1;  -- stage 2: settled, safe to use
            end if;
        end if;
    end process;

    data_in_sync <= sync2;
end architecture rtl;
