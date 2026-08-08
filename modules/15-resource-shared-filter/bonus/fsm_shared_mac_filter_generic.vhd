-- ============================================================
-- BONUS / STRETCH REFERENCE - Generalized NUM_TAPS resource-shared filter
--
-- This is Module 15's own coursework stretch goal, worked as a reference:
-- the fixed S_MAC0/S_MAC1/S_MAC2 named states are replaced by a single
-- counter-driven state variable, and the tap count is promoted to a real
-- NUM_TAPS generic - so the same design handles a 3-tap OR 5-tap (or any
-- other length) kernel just by changing a generic and the H array, with
-- no restructuring of the FSM or datapath needed.
--
-- State encoding (an integer, not an enumerated type, so it can range
-- over a generic-controlled bound):
--   0            = IDLE   (waiting for start)
--   1..NUM_TAPS  = MAC step for tap (state-1) - mux selects x(state-1)/H(state-1)
--   NUM_TAPS+1   = DONE    (result valid on y_out for one cycle, then back to IDLE)
--
-- IMPORTANT - READ BEFORE TRUSTING THIS: every other file in this course
-- was hand-verified by actually running it through Vivado's xsim. This
-- file was NOT - it was written in an environment without Vivado
-- available. The expected testbench values below were checked
-- independently with a plain Python calculation (sum of h[k]*x[k]), so
-- the ARITHMETIC is right, but the VHDL itself hasn't been compiled or
-- simulated. Please run generic_filter_tb.vhd yourself before trusting
-- this the way you'd trust modules/15-.../solutions/coursework_solution.vhd
-- (which Alex did verify). Treat this as a stretch reference to compare
-- your own attempt against, not a pre-verified answer key.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.generic_filter_pkg.all;

entity fsm_shared_mac_filter_generic is
    generic (
        NUM_TAPS  : integer := 5;
        ACC_WIDTH : integer := 16;
        H         : tap_coeff_array_t(0 to NUM_TAPS-1) := (
            to_signed(1,3), to_signed(2,3), to_signed(3,3), to_signed(2,3), to_signed(1,3)
        )
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        start : in  std_logic;
        x     : in  tap_data_array_t(0 to NUM_TAPS-1);
        y_out : out std_logic_vector(ACC_WIDTH-1 downto 0);
        done  : out std_logic
    );
end entity fsm_shared_mac_filter_generic;

architecture rtl of fsm_shared_mac_filter_generic is
    constant DATA_WIDTH  : integer := 8;  -- must match generic_filter_pkg's tap_data_t width
    constant COEFF_WIDTH : integer := 3;  -- must match generic_filter_pkg's tap_coeff_t width

    signal state : integer range 0 to NUM_TAPS+1 := 0;

    signal mux_x   : tap_data_t;
    signal mux_h   : tap_coeff_t;
    signal product : signed(DATA_WIDTH+COEFF_WIDTH-1 downto 0);
    signal acc     : signed(ACC_WIDTH-1 downto 0) := (others => '0');

    -- true during any of the NUM_TAPS multiply-accumulate steps (state 1..NUM_TAPS)
    signal in_mac : boolean;
begin
    in_mac <= (state >= 1) and (state <= NUM_TAPS);

    -- ---- state register + next-state (counter-driven, not named states) ----
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= 0;
            elsif state = 0 then
                if start = '1' then
                    state <= 1;
                end if;
            elsif in_mac then
                state <= state + 1;          -- advance to next tap, or to NUM_TAPS+1 (DONE) on the last one
            else
                state <= 0;                  -- was DONE (NUM_TAPS+1) -> back to IDLE
            end if;
        end if;
    end process;

    -- ---- datapath: shared multiplier, fed by the counter-indexed mux ----
    mux_x <= x(state - 1) when in_mac else (others => '0');
    mux_h <= H(state - 1) when in_mac else (others => '0');

    product <= mux_x * mux_h;

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                acc <= (others => '0');
            elsif state = 0 and start = '1' then
                acc <= (others => '0');       -- clear for a fresh computation
            elsif in_mac then
                acc <= acc + resize(product, ACC_WIDTH);
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(acc);
    done  <= '1' when state = NUM_TAPS + 1 else '0';
end architecture rtl;
