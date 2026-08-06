-- ============================================================
-- REFERENCE SOLUTION — FSM-Controlled, Resource-Shared 3-Tap Filter
-- Try the exercise yourself first (coursework_skeleton.vhd).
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

    mux_x <= x0_s when state = S_MAC0 else
             x1_s when state = S_MAC1 else
             x2_s when state = S_MAC2 else
             (others => '0');

    mux_h <= H0 when state = S_MAC0 else
             H1 when state = S_MAC1 else
             H2 when state = S_MAC2 else
             (others => '0');

    product <= mux_x * mux_h;

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                acc <= (others => '0');
            elsif state = S_IDLE and start = '1' then
                acc <= (others => '0');
            elsif state = S_MAC0 or state = S_MAC1 or state = S_MAC2 then
                acc <= acc + resize(product, ACC_WIDTH);
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(acc);
    done  <= '1' when state = S_DONE else '0';
end architecture rtl;
