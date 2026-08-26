library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- An AXI4-Stream SOURCE: a free-running counter offered as a stream. The
-- "m_" prefix is standard AXI-Stream naming for a MASTER interface (this
-- entity is driving data outward, downstream). m_tvalid/m_tready/m_tdata
-- are exactly the industry-standard names for the valid/ready/data
-- signals you've already been using since Module 10 (valid_out) and
-- Module 13 (valid_out again) - AXI4-Stream is largely that same idea,
-- formalized with standard names, plus ONE new piece: TREADY.
--
-- THE CORE RULE: a transfer happens on any cycle where BOTH tvalid AND
-- tready are high, simultaneously. If tready is low, the source must
-- HOLD tdata/tvalid stable - never drop or advance data while waiting.
-- That's exactly what `count` not advancing (below) implements.

entity axis_counter_source is
    generic (
        DATA_WIDTH : integer := 8
    );
    port (
        clk      : in  std_logic;
        reset    : in  std_logic;
        m_tready : in  std_logic;                             -- downstream says "I can accept data"
        m_tvalid : out std_logic;                             -- this entity says "tdata is valid"
        m_tdata  : out std_logic_vector(DATA_WIDTH-1 downto 0)
    );
end entity axis_counter_source;

architecture rtl of axis_counter_source is
    signal count     : unsigned(DATA_WIDTH-1 downto 0) := (others => '0');
    signal valid_reg : std_logic := '0';
begin
    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                count     <= (others => '0');
                valid_reg <= '0';
            else
                valid_reg <= '1';  -- a free-running counter always has a next value ready to offer

                if valid_reg = '1' and m_tready = '1' then
                    count <= count + 1;  -- ONLY advance once the current value was actually accepted
                end if;
                -- if m_tready='0': count and valid_reg both hold - correct backpressure behaviour
            end if;
        end if;
    end process;

    m_tvalid <= valid_reg;
    m_tdata  <= std_logic_vector(count);
end architecture rtl;
