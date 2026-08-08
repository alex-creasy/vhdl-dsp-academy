-- ============================================================
-- REFERENCE SOLUTION - Moore-style Overlapping "101" Sequence Detector
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity moore_101_detector is
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        bit_in   : in  std_logic;
        detected : out std_logic
    );
end entity moore_101_detector;

architecture rtl of moore_101_detector is
    type state_t is (S_IDLE, S_GOT1, S_GOT10, S_MATCH);
    signal state, next_state : state_t;
begin

    p_reg: process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= S_IDLE;
            else
                state <= next_state;
            end if;
        end if;
    end process p_reg;

    p_next: process (state, bit_in)
    begin
        case state is
            when S_IDLE =>
                if bit_in = '1' then next_state <= S_GOT1; else next_state <= S_IDLE; end if;

            when S_GOT1 =>
                if bit_in = '1' then next_state <= S_GOT1; else next_state <= S_GOT10; end if;

            when S_GOT10 =>
                if bit_in = '1' then next_state <= S_MATCH; else next_state <= S_IDLE; end if;

            when S_MATCH =>
                if bit_in = '1' then next_state <= S_GOT1; else next_state <= S_GOT10; end if;
        end case;
    end process p_next;

    detected <= '1' when state = S_MATCH else '0';

end architecture rtl;
