library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- An AXI4-Stream SINK: accumulates every value it accepts. The "s_"
-- prefix is standard naming for a SLAVE interface (this entity is
-- receiving data from upstream). Deliberately not ready every 4th cycle
-- (via a free-running 2-bit counter, reusing Module 2's wraparound
-- behaviour as a genuine feature here, not a bug) — this is what
-- exercises backpressure: whatever's connected upstream (this module's
-- coursework connects Example 1) must correctly stall during those cycles.

entity axis_sink_accumulate is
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
end entity axis_sink_accumulate;

architecture rtl of axis_sink_accumulate is
    signal ready_reg   : std_logic;
    signal pause_count : unsigned(1 downto 0) := (others => '0');  -- free-running 0,1,2,3,0,1,2,3,...
    signal acc         : unsigned(ACC_WIDTH-1 downto 0) := (others => '0');
begin
    -- not ready exactly 1 cycle out of every 4 — deliberate, periodic backpressure
    ready_reg <= '0' when pause_count = 3 else '1';
    s_tready  <= ready_reg;

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                acc         <= (others => '0');
                pause_count <= (others => '0');
            else
                pause_count <= pause_count + 1;
                if s_tvalid = '1' and ready_reg = '1' then
                    acc <= acc + resize(unsigned(s_tdata), ACC_WIDTH);
                end if;
            end if;
        end if;
    end process;

    acc_out <= std_logic_vector(acc);
end architecture rtl;
