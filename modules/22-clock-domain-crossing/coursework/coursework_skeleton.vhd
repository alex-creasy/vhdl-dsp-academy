-- ============================================================
-- COURSEWORK: Round-Trip Request/Acknowledge Handshake
-- Module 22 - Clock Domain Crossing
--
-- Builds a minimal two-way handshake by structurally reusing sync_2ff
-- TWICE - once for the request direction (src -> dst), once for the
-- acknowledge direction (dst -> src) - exactly Module 3's
-- half_adder/full_adder composition style, applied here.
--
-- req_in is held as a LEVEL (not a pulse) by whoever drives this entity,
-- deliberately avoiding the pulse-timing complexity from Example 2 -
-- level signals are what Example 1's plain double-flop handles safely.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity req_ack_handshake is
    port (
        clk_src      : in  std_logic;
        clk_dst      : in  std_logic;
        req_in       : in  std_logic;  -- level, driven and HELD by the source side
        req_seen_dst : out std_logic;  -- the request, synchronized into the destination domain
        ack_out      : out std_logic   -- the acknowledge, synchronized back into the source domain
    );
end entity req_ack_handshake;

architecture rtl of req_ack_handshake is
    component sync_2ff is
        port (
            clk_dst  : in  std_logic;
            async_in : in  std_logic;
            sync_out : out std_logic
        );
    end component;

    signal req_seen_dst_i : std_logic;  -- internal copy, needed since req_seen_dst is a port
                                          -- (used both as an output AND fed back into the ack synchronizer)
begin

    -- TODO: instantiate sync_2ff to synchronize req_in INTO the destination
    -- domain. Its clk_dst port should be driven by this entity's clk_dst;
    -- its async_in should be req_in; its sync_out should drive req_seen_dst_i.


    -- TODO: instantiate a SECOND sync_2ff to synchronize req_seen_dst_i
    -- back INTO the source domain - this is the acknowledge path. Its
    -- clk_dst port should be driven by this entity's clk_SRC (the
    -- component's generic port name is just "clk_dst" meaning "whichever
    -- domain we're synchronizing INTO" - for this second instance,
    -- that's the source domain). Its async_in should be req_seen_dst_i;
    -- its sync_out should drive ack_out.


    req_seen_dst <= req_seen_dst_i;

end architecture rtl;
