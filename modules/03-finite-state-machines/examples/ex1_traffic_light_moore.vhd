library ieee;
use ieee.std_logic_1164.all;

-- Simplified for teaching FSM structure: cycles every clock edge, no timer.
-- A real controller would gate each transition behind a counter (e.g. "stay
-- RED for 40 cycles") - straightforward to add once you've done Module 2's
-- counter, but deliberately left out here so this example stays focused on
-- the FSM structure itself.

entity traffic_light_moore is
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;  -- synchronous, active-high
        red    : out std_logic;
        yellow : out std_logic;
        green  : out std_logic
    );
end entity traffic_light_moore;

architecture rtl of traffic_light_moore is
    type light_state_t is (S_RED, S_GREEN, S_YELLOW);
    signal state, next_state : light_state_t;
begin

    -- process 1: state register
    p_reg: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= S_RED;
            else
                state <= next_state;
            end if;
        end if;
    end process p_reg;

    -- process 2: next-state logic (purely a function of state - no inputs here)
    p_next: process (state)
    begin
        case state is
            when S_RED    => next_state <= S_GREEN;
            when S_GREEN  => next_state <= S_YELLOW;
            when S_YELLOW => next_state <= S_RED;
        end case;
    end process p_next;

    -- Moore outputs: pure function of state, not of any input - this is
    -- the defining trait of a Moore machine, and why it can be written as
    -- a plain concurrent assignment rather than living inside a process.
    red    <= '1' when state = S_RED    else '0';
    green  <= '1' when state = S_GREEN  else '0';
    yellow <= '1' when state = S_YELLOW else '0';

end architecture rtl;
