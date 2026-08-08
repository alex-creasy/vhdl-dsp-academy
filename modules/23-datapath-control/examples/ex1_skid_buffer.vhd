library ieee;
use ieee.std_logic_1164.all;

-- A skid buffer: the standard fix for a ready that costs you throughput.
--
-- The obvious way to add back-pressure is to make your ready depend on
-- the downstream ready:
--
--     in_ready <= out_ready;              -- combinational path straight through
--
-- That works and it is what most people write first. The cost is a
-- combinational path running from the far end of the pipeline back to
-- the beginning; string a few stages together and that path is the
-- critical path. Worse, if anyone downstream ever makes THEIR ready
-- depend combinationally on THEIR valid, the loop closes and the design
-- deadlocks -- an error no simulation of a single block will show.
--
-- A skid buffer breaks the path by registering both directions. It can
-- hold ONE extra item: the one already in flight when the downstream
-- went not-ready. Hence the name -- it is the room to skid to a stop.

entity skid_buffer is
    generic (
        DATA_WIDTH : integer := 8
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        -- upstream
        in_valid  : in  std_logic;
        in_ready  : out std_logic;
        in_data   : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        -- downstream
        out_valid : out std_logic;
        out_ready : in  std_logic;
        out_data  : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity skid_buffer;

architecture rtl of skid_buffer is
    signal buf_valid : std_logic := '0';
    signal buf_data  : std_logic_vector(DATA_WIDTH-1 downto 0) := (others => '0');
    signal skid_valid : std_logic := '0';
    signal skid_data  : std_logic_vector(DATA_WIDTH-1 downto 0) := (others => '0');
begin
    -- We can accept whenever the skid slot is free. Note that this does
    -- NOT look at out_ready: that is the entire point.
    in_ready  <= not skid_valid;

    out_valid <= buf_valid;
    out_data  <= buf_data;

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                buf_valid  <= '0';
                skid_valid <= '0';
                buf_data   <= (others => '0');
                skid_data  <= (others => '0');
            else
                -- Did the downstream take what we were offering?
                if out_ready = '1' or buf_valid = '0' then
                    -- The output slot is free this cycle. Refill it from
                    -- the skid slot first (order matters, or items
                    -- overtake each other), then from the input.
                    if skid_valid = '1' then
                        buf_data   <= skid_data;
                        buf_valid  <= '1';
                        skid_valid <= '0';
                    elsif in_valid = '1' and skid_valid = '0' then
                        buf_data  <= in_data;
                        buf_valid <= '1';
                    else
                        buf_valid <= '0';
                    end if;
                elsif in_valid = '1' and skid_valid = '0' then
                    -- Output is stalled but something arrived. Catch it
                    -- in the skid slot; next cycle in_ready drops.
                    skid_data  <= in_data;
                    skid_valid <= '1';
                end if;
            end if;
        end if;
    end process;
end architecture rtl;
