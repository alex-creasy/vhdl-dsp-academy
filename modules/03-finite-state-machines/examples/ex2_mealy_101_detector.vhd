library ieee;
use ieee.std_logic_1164.all;

-- Mealy detector for the overlapping pattern "101" in a serial bit stream.
-- 'detected' is asserted COMBINATIONALLY, in the same cycle the completing
-- bit is presented — that's the defining trait of Mealy: output = f(state,
-- input), not just f(state). Compare this against the Moore version you'll
-- build in this module's coursework, which needs an extra state and outputs
-- one cycle later, but whose output can't glitch mid-cycle the way a Mealy
-- output theoretically can if bit_in isn't clean.

entity mealy_101_detector is
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;  -- synchronous, active-high
        bit_in   : in  std_logic;
        detected : out std_logic
    );
end entity mealy_101_detector;

architecture rtl of mealy_101_detector is
    type state_t is (S0, S1, S2);  -- S0=no match, S1=matched "1", S2=matched "10"
    signal state, next_state : state_t;
begin

    p_reg: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= S0;
            else
                state <= next_state;
            end if;
        end if;
    end process p_reg;

    -- next-state AND output logic together — both depend on (state, bit_in),
    -- which is exactly what makes this a Mealy machine.
    p_comb: process (state, bit_in)
    begin
        detected <= '0';
        case state is
            when S0 =>
                if bit_in = '1' then next_state <= S1; else next_state <= S0; end if;

            when S1 =>
                if bit_in = '1' then
                    next_state <= S1;
                else
                    next_state <= S2;
                end if;

            when S2 =>
                if bit_in = '1' then
                    next_state <= S1;
                    detected  <= '1';  -- completing "101" right now, this cycle
                else
                    next_state <= S0;
                end if;
        end case;
    end process p_comb;

end architecture rtl;
