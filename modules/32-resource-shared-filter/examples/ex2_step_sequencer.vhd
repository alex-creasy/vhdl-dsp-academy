library ieee;
use ieee.std_logic_1164.all;

-- The CONTROL half of the pattern, isolated from any real datapath -
-- exactly Module 5's two-process FSM style, sequencing through 3 steps
-- on a start pulse, then signalling done. step_idx and step_valid are
-- exactly what the coursework uses to drive shared_multiplier's `sel`
-- input (generalized from 2-way to 3-way) and gate the accumulator.

entity step_sequencer is
    port (
        clk        : in  std_logic;
        reset      : in  std_logic;
        start      : in  std_logic;
        step_idx   : out std_logic_vector(1 downto 0);  -- 00, 01, 10 across the 3 steps
        step_valid : out std_logic;                       -- high during each of the 3 steps
        done       : out std_logic                        -- high for one cycle once all steps are complete
    );
end entity step_sequencer;

architecture rtl of step_sequencer is
    type state_t is (S_IDLE, S_STEP0, S_STEP1, S_STEP2, S_DONE);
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

    p_next: process (state, start)
    begin
        case state is
            when S_IDLE  => if start = '1' then next_state <= S_STEP0; else next_state <= S_IDLE; end if;
            when S_STEP0 => next_state <= S_STEP1;
            when S_STEP1 => next_state <= S_STEP2;
            when S_STEP2 => next_state <= S_DONE;
            when S_DONE  => next_state <= S_IDLE;
        end case;
    end process p_next;

    step_idx   <= "00" when state = S_STEP0 else
                  "01" when state = S_STEP1 else
                  "10" when state = S_STEP2 else
                  "00";
    step_valid <= '1' when (state = S_STEP0 or state = S_STEP1 or state = S_STEP2) else '0';
    done       <= '1' when state = S_DONE else '0';
end architecture rtl;
