-- ============================================================
-- shared_fir_stream.vhd
--
-- Wraps the coursework's shared-multiplier filter in a streaming
-- interface, so the capstone can be CHARACTERISED rather than just
-- checked against ten vectors.
--
-- Two jobs, and the second is the interesting one:
--
--   1. Keep a 3-deep window of the incoming stream, shifted every clock.
--
--   2. HOLD that window still while the shared datapath walks it. The
--      inner design reads x0, x1 and x2 on three consecutive cycles. If
--      the window kept shifting underneath it, each tap would be taken
--      from a different window and the result would be a diagonal smear
--      across three of them -- arithmetic that looks plausible and is
--      not a filter at all.
--
-- That is Module 23's lesson arriving at the capstone: a shared datapath
-- needs its inputs held for as long as it takes to walk them, and
-- holding them is the controller's job.
--
-- Cadence: one result every 5 clocks. IDLE, MAC0, MAC1, MAC2, DONE.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity shared_fir_stream is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 16
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        x_in    : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out   : out std_logic_vector(ACC_WIDTH-1 downto 0);
        y_valid : out std_logic
    );
end entity shared_fir_stream;

architecture rtl of shared_fir_stream is
    -- The sliding window, shifted every clock. w0 is the newest sample.
    signal w0, w1, w2 : std_logic_vector(DATA_WIDTH-1 downto 0)
        := (others => '0');

    -- The same three values, HELD for the duration of one MAC pass.
    signal h0, h1, h2 : std_logic_vector(DATA_WIDTH-1 downto 0)
        := (others => '0');

    -- 0 = the inner FSM is idle and will accept a start. The inner design
    -- doesn't expose its state, and the cadence is fixed, so the
    -- controller simply keeps its own count and stays in lockstep. The
    -- testbench checks that assumption rather than trusting it.
    signal phase : integer range 0 to 4 := 0;

    signal start_i : std_logic;
    signal done_i  : std_logic;
    signal y_i     : std_logic_vector(ACC_WIDTH-1 downto 0);
begin

    dut: entity work.fsm_shared_mac_filter
        generic map (DATA_WIDTH => DATA_WIDTH, ACC_WIDTH => ACC_WIDTH)
        port map (
            clk => clk, reset => reset, start => start_i,
            x0 => h0, x1 => h1, x2 => h2,
            y_out => y_i, done => done_i
        );

    start_i <= '1' when phase = 0 else '0';

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                w0 <= (others => '0');
                w1 <= (others => '0');
                w2 <= (others => '0');
                h0 <= (others => '0');
                h1 <= (others => '0');
                h2 <= (others => '0');
                phase   <= 0;
                y_out   <= (others => '0');
                y_valid <= '0';
            else
                -- The window slides on every clock, whatever the datapath
                -- is doing. This is the full-rate stream.
                w0 <= x_in;
                w1 <= w0;
                w2 <= w1;

                -- Snapshot it only at the start of a pass.
                if phase = 0 then
                    h0 <= w0;
                    h1 <= w1;
                    h2 <= w2;
                end if;

                if phase = 4 then
                    phase <= 0;
                else
                    phase <= phase + 1;
                end if;

                -- done_i is high for the whole of phase 4, so registering
                -- it here gives exactly one valid per pass.
                y_valid <= done_i;
                if done_i = '1' then
                    y_out <= y_i;
                end if;
            end if;
        end if;
    end process;

end architecture rtl;
