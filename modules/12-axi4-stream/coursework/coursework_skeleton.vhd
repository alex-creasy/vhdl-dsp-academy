-- ============================================================
-- COURSEWORK: Connect an AXI4-Stream Source to a Sink
-- Module 12 - AXI4-Stream Interfacing
--
-- Wires Example 1 (axis_counter_source) directly into Example 2
-- (axis_sink_accumulate) - a genuine point-to-point AXI-Stream
-- connection. The wiring rule is always the same: a master's tvalid/tdata
-- connect straight to the matching slave's tvalid/tdata, and the
-- slave's tready connects BACK to the master's tready (the only signal
-- that flows "upstream," against the data direction).
--
-- Despite the sink deliberately stalling 1 cycle out of every 4, the
-- source must correctly hold its value during those cycles - meaning
-- every value the source produces (0, 1, 2, 3, ...) should be accepted
-- into the sink's accumulator EXACTLY once: none skipped, none doubled.
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity axis_pipeline_coursework is
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        acc_out : out std_logic_vector(15 downto 0)
    );
end entity axis_pipeline_coursework;

architecture rtl of axis_pipeline_coursework is
    component axis_counter_source is
        generic (
            DATA_WIDTH : integer := 8
        );
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            m_tready : in  std_logic;
            m_tvalid : out std_logic;
            m_tdata  : out std_logic_vector(DATA_WIDTH-1 downto 0)
        );
    end component;

    component axis_sink_accumulate is
        generic (
            DATA_WIDTH : integer := 8;
            ACC_WIDTH  : integer := 16
        );
        port (
            clk      : in  std_logic;
            reset    : in  std_logic;
            s_tvalid : in  std_logic;
            s_tready : out std_logic;
            s_tdata  : in  std_logic_vector(DATA_WIDTH-1 downto 0);
            acc_out  : out std_logic_vector(ACC_WIDTH-1 downto 0)
        );
    end component;

    -- TODO: declare three internal signals for the connection between
    -- source and sink: a tvalid wire, a tready wire, and a tdata wire
    -- (std_logic_vector(7 downto 0)).

begin

    -- TODO: instantiate axis_counter_source, with:
    --   m_tready <= the tready wire you declared above
    --   m_tvalid => the tvalid wire
    --   m_tdata  => the tdata wire

    -- TODO: instantiate axis_sink_accumulate, with:
    --   s_tvalid <= the SAME tvalid wire
    --   s_tready => the SAME tready wire (this is the "flows backward" connection)
    --   s_tdata  <= the SAME tdata wire
    --   acc_out  => this entity's own acc_out port


end architecture rtl;
