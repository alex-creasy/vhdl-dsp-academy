library ieee;
use ieee.std_logic_1164.all;

-- The standard building block for crossing a SINGLE-BIT LEVEL signal
-- between two clock domains: two flip-flops in series, both clocked by
-- the DESTINATION clock, with no combinational logic between them.
--
-- IMPORTANT, HONEST LIMITATION: RTL simulation cannot demonstrate what
-- this circuit actually protects against. Metastability is a genuinely
-- ANALOG phenomenon - a flip-flop's output entering an unstable voltage
-- between '0' and '1' when its input changes too close to a clock edge.
-- Digital simulation models registers as ideal, instantaneous devices
-- with no such state, so a testbench can only verify this circuit's
-- LOGICAL behaviour (that a value correctly, eventually, appears in the
-- destination domain) - never the actual protection a real synchronizer
-- provides in silicon. That protection is a hardware-level guarantee
-- (an extremely low, well-characterized probability of failure per
-- transfer), not something visible here.

entity sync_2ff is
    port (
        clk_dst  : in  std_logic;  -- the DESTINATION domain's clock
        async_in : in  std_logic;  -- a signal from some OTHER, unrelated clock domain
        sync_out : out std_logic
    );
end entity sync_2ff;

architecture rtl of sync_2ff is
    signal stage1, stage2 : std_logic := '0';
begin
    process (clk_dst)
    begin
        if rising_edge(clk_dst) then
            stage1 <= async_in;  -- may, in real hardware, briefly go metastable
            stage2 <= stage1;    -- by now, virtually certain to have resolved
        end if;
    end process;

    sync_out <= stage2;
end architecture rtl;
