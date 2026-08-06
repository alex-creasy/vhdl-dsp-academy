-- ============================================================
-- COURSEWORK: Moore-style Overlapping "101" Sequence Detector
-- Module 03 — Finite State Machines (Moore & Mealy)
--
-- This is deliberately the SAME functional detector as this module's
-- Mealy example (ex2_mealy_101_detector.vhd) — same input/output
-- behaviour, different style. Once both are working, it's worth
-- comparing their waveforms side by side: the Mealy version's
-- 'detected' pulse lines up with the bit that completes the match;
-- this Moore version's pulse appears one clock cycle later (the cycle
-- AFTER that bit was processed), because Moore outputs are registered
-- state, not a combinational function of the current input.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
--
-- State transition table (state, bit_in -> next_state):
--   S_IDLE,  bit=1 -> S_GOT1     |  S_IDLE,  bit=0 -> S_IDLE
--   S_GOT1,  bit=1 -> S_GOT1     |  S_GOT1,  bit=0 -> S_GOT10
--   S_GOT10, bit=1 -> S_MATCH    |  S_GOT10, bit=0 -> S_IDLE
--   S_MATCH, bit=1 -> S_GOT1     |  S_MATCH, bit=0 -> S_GOT10
--
-- Output: detected = '1' whenever state = S_MATCH, '0' otherwise
--         (pure function of state -> Moore).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity moore_101_detector is
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;  -- synchronous, active-high
        bit_in   : in  std_logic;
        detected : out std_logic
    );
end entity moore_101_detector;

architecture rtl of moore_101_detector is
    type state_t is (S_IDLE, S_GOT1, S_GOT10, S_MATCH);
    signal state, next_state : state_t;
begin

    -- TODO: process 1 — state register.
    -- On rising_edge(clk): if reset='1' then state <= S_IDLE;
    -- else state <= next_state;


    -- TODO: process 2 — next-state logic.
    -- Sensitivity list: (state, bit_in). Implement the transition table
    -- above with a case statement on `state`, each branch an if/else on
    -- `bit_in` that sets `next_state`.


    -- TODO: Moore output — a single concurrent assignment, e.g.
    -- detected <= '1' when state = S_MATCH else '0';


end architecture rtl;
