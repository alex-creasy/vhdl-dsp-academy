-- ============================================================
-- CAPSTONE COURSEWORK: FSM-Controlled, Resource-Shared 3-Tap Filter
-- Module 32 - Resource-Shared, FSM-Controlled Filter
--
-- Combines Example 1's shared-multiplier idea with Example 2's FSM
-- control pattern into a complete filter: given three samples directly
-- (x0, x1, x2 - a single-shot computation, not a continuous stream) and
-- a start pulse, sequences through all 3 taps using ONE multiplier and
-- ONE accumulator, asserting `done` with the final result - computing
-- h[0]*x0 + h[1]*x1 + h[2]*x2 for the same h=[1,2,1] kernel from
-- Module 11, just built with a single shared multiplier instead of
-- three parallel ones.
--
-- This ties together nearly the whole course: Module 5's two-process
-- FSM style, Module 9's fixed-point reasoning, Module 10's MAC shape,
-- and Module 11's filter coefficients - as one resource-conscious design.
--
-- The FSM (state register + next-state logic) is given, matching
-- Example 2 exactly. Fill in the datapath TODOs.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity fsm_shared_mac_filter is
    generic (
        DATA_WIDTH  : integer := 8;
        COEFF_WIDTH : integer := 3;
        ACC_WIDTH   : integer := 16
    );
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        start  : in  std_logic;
        x0, x1, x2 : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out  : out std_logic_vector(ACC_WIDTH-1 downto 0);
        done   : out std_logic
    );
end entity fsm_shared_mac_filter;

architecture rtl of fsm_shared_mac_filter is
    type state_t is (S_IDLE, S_MAC0, S_MAC1, S_MAC2, S_DONE);
    signal state, next_state : state_t;

    constant H0 : signed(COEFF_WIDTH-1 downto 0) := to_signed(1, COEFF_WIDTH);
    constant H1 : signed(COEFF_WIDTH-1 downto 0) := to_signed(2, COEFF_WIDTH);
    constant H2 : signed(COEFF_WIDTH-1 downto 0) := to_signed(1, COEFF_WIDTH);

    signal x0_s, x1_s, x2_s : signed(DATA_WIDTH-1 downto 0);
    signal mux_x : signed(DATA_WIDTH-1 downto 0);
    signal mux_h : signed(COEFF_WIDTH-1 downto 0);
    signal product : signed(DATA_WIDTH+COEFF_WIDTH-1 downto 0);
    signal acc : signed(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    x0_s <= signed(x0);
    x1_s <= signed(x1);
    x2_s <= signed(x2);

    -- given: the FSM, exactly Example 2's pattern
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
            when S_IDLE  => if start = '1' then next_state <= S_MAC0; else next_state <= S_IDLE; end if;
            when S_MAC0  => next_state <= S_MAC1;
            when S_MAC1  => next_state <= S_MAC2;
            when S_MAC2  => next_state <= S_DONE;
            when S_DONE  => next_state <= S_IDLE;
        end case;
    end process p_next;

    -- TODO: the shared datapath mux - select which sample and which
    -- coefficient feed the ONE multiplier, based on the current state:
    --   state = S_MAC0 -> x0_s, H0
    --   state = S_MAC1 -> x1_s, H1
    --   state = S_MAC2 -> x2_s, H2
    --   otherwise       -> doesn't matter (e.g. (others => '0'))
    -- mux_x <= ...
    -- mux_h <= ...


    -- given: the single shared multiplier
    product <= mux_x * mux_h;

    -- TODO: the accumulator process, on rising_edge(clk):
    --   if reset='1': acc <= (others => '0')
    --   elsif state=S_IDLE and start='1': acc <= (others => '0')   -- clear for a new computation
    --   elsif state is S_MAC0, S_MAC1, or S_MAC2: acc <= acc + resize(product, ACC_WIDTH)
    --   (otherwise: hold acc unchanged - no explicit action needed)


    y_out <= std_logic_vector(acc);
    done  <= '1' when state = S_DONE else '0';
end architecture rtl;
