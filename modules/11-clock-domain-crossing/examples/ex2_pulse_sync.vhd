library ieee;
use ieee.std_logic_1164.all;

-- Why Example 1's plain double-flop isn't enough for a PULSE (a signal
-- that's only high for one clock cycle): if that one source cycle simply
-- doesn't line up with when the destination clock samples it, the pulse
-- can be missed entirely. The standard fix: don't send the pulse itself
-- across — TOGGLE a bit every time the source event happens (a level,
-- which can't be "missed" the way a narrow pulse can), synchronize THAT
-- toggle bit with Example 1's double-flop, then detect a CHANGE in the
-- synchronized copy to regenerate a clean one-cycle pulse in the
-- destination domain.

entity pulse_sync is
    port (
        clk_src  : in  std_logic;
        pulse_in : in  std_logic;  -- a single-cycle pulse in the SOURCE domain
        clk_dst  : in  std_logic;
        pulse_out : out std_logic  -- a regenerated single-cycle pulse in the DESTINATION domain
    );
end entity pulse_sync;

architecture rtl of pulse_sync is
    signal toggle_reg      : std_logic := '0';
    signal sync1, sync2    : std_logic := '0';
    signal sync2_delayed   : std_logic := '0';
begin

    -- source domain: toggle on every pulse
    process (clk_src)
    begin
        if rising_edge(clk_src) then
            if pulse_in = '1' then
                toggle_reg <= not toggle_reg;
            end if;
        end if;
    end process;

    -- destination domain: double-flop the toggle bit (Example 1's exact structure)
    process (clk_dst)
    begin
        if rising_edge(clk_dst) then
            sync1        <= toggle_reg;
            sync2        <= sync1;
            sync2_delayed <= sync2;
        end if;
    end process;

    -- a change in the synchronized toggle bit = exactly one destination-domain pulse
    pulse_out <= sync2 xor sync2_delayed;

end architecture rtl;
