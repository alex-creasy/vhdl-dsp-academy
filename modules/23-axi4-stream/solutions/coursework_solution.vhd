-- ============================================================
-- REFERENCE SOLUTION - Connect an AXI4-Stream Source to a Sink
-- Try the exercise yourself first (coursework_skeleton.vhd).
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

    signal tvalid_w : std_logic;
    signal tready_w : std_logic;
    signal tdata_w  : std_logic_vector(7 downto 0);
begin

    source: axis_counter_source
        generic map (DATA_WIDTH => 8)
        port map (clk => clk, reset => reset, m_tready => tready_w, m_tvalid => tvalid_w, m_tdata => tdata_w);

    sink: axis_sink_accumulate
        generic map (DATA_WIDTH => 8, ACC_WIDTH => 16)
        port map (clk => clk, reset => reset, s_tvalid => tvalid_w, s_tready => tready_w,
                   s_tdata => tdata_w, acc_out => acc_out);

end architecture rtl;
