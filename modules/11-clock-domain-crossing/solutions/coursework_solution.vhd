-- ============================================================
-- REFERENCE SOLUTION — Round-Trip Request/Acknowledge Handshake
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity req_ack_handshake is
    port (
        clk_src      : in  std_logic;
        clk_dst      : in  std_logic;
        req_in       : in  std_logic;
        req_seen_dst : out std_logic;
        ack_out      : out std_logic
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

    signal req_seen_dst_i : std_logic;
begin

    sync_req: sync_2ff
        port map (clk_dst => clk_dst, async_in => req_in, sync_out => req_seen_dst_i);

    sync_ack: sync_2ff
        port map (clk_dst => clk_src, async_in => req_seen_dst_i, sync_out => ack_out);

    req_seen_dst <= req_seen_dst_i;

end architecture rtl;
