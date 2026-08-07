library ieee;
use ieee.std_logic_1164.all;

-- Sends the byte 0x53 and samples the tx line every clock edge for the
-- entire 40-cycle frame (CLKS_PER_BIT=4 x 10 bit-times: 1 start + 8 data +
-- 1 stop). Checked against a hand/Python-verified expected sequence:
-- 4 cycles of '0' (start), then each data bit LSB-first for 4 cycles each
-- (0x53 = 0b01010011, so bit0=1, bit1=1, bit2=0, ... bit7=0), then 4 cycles
-- of '1' (stop).

entity uart_tx_tb is
end entity uart_tx_tb;

architecture sim of uart_tx_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal tx_start : std_logic := '0';
    signal tx_data  : std_logic_vector(7 downto 0) := x"53";
    signal tx       : std_logic;
    signal tx_busy  : std_logic;
    signal pass_count, fail_count : integer := 0;

    type bit_array is array (natural range <>) of std_logic;
    constant expected : bit_array(0 to 39) := (
        '0','0','0','0',                     -- start bit
        '1','1','1','1',   '1','1','1','1',  -- bit0=1, bit1=1
        '0','0','0','0',   '0','0','0','0',  -- bit2=0, bit3=0
        '1','1','1','1',   '0','0','0','0',  -- bit4=1, bit5=0
        '1','1','1','1',   '0','0','0','0',  -- bit6=1, bit7=0
        '1','1','1','1'                       -- stop bit
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.uart_tx
        generic map (CLKS_PER_BIT => 4)
        port map (clk => clk, reset => reset, tx_start => tx_start,
                   tx_data => tx_data, tx => tx, tx_busy => tx_busy);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;   -- reset held
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        tx_start <= '1';
        wait until rising_edge(clk);                  -- DUT samples tx_start here
        tx_start <= '0';

        for i in 0 to 39 loop
            wait until rising_edge(clk); wait for 1 ns;
            if tx = expected(i) then
                pass_count <= pass_count + 1;
            else
                report "FAIL: cycle " & integer'image(i) & " expected=" & std_logic'image(expected(i)) &
                       " got=" & std_logic'image(tx)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "PASS: all 40 cycles of the 0x53 frame matched (start/data/stop)";
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing"
                severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
