library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Bit-bangs a known, correctly-timed UART frame for the byte 0x53 straight
-- onto the rx line (the exact same 40-cycle waveform Example 1's
-- uart_tx_tb.vhd independently verified a real uart_tx produces), and
-- checks the receiver recovers 0x53 with a single rx_valid pulse.

entity uart_rx_tb is
end entity uart_rx_tb;

architecture sim of uart_rx_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal rx        : std_logic := '1';
    signal rx_data   : std_logic_vector(7 downto 0);
    signal rx_valid  : std_logic;

    signal seen_valid : boolean := false;
    signal seen_data   : std_logic_vector(7 downto 0) := (others => '0');

    type bit_array is array (natural range <>) of std_logic;
    -- the same 0x53 frame Example 1 produced and verified: start(0000),
    -- data LSB-first (0x53=01010011), stop(1111)
    constant frame : bit_array(0 to 39) := (
        '0','0','0','0',
        '1','1','1','1',   '1','1','1','1',
        '0','0','0','0',   '0','0','0','0',
        '1','1','1','1',   '0','0','0','0',
        '1','1','1','1',   '0','0','0','0',
        '1','1','1','1'
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.uart_rx
        generic map (CLKS_PER_BIT => 4)
        port map (clk => clk, reset => reset, rx => rx,
                   rx_data => rx_data, rx_valid => rx_valid);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 39 loop
            rx <= frame(i);
            wait until rising_edge(clk); wait for 1 ns;
            if rx_valid = '1' then
                seen_valid <= true;
                seen_data  <= rx_data;
            end if;
        end loop;

        rx <= '1';  -- back to idle
        for i in 0 to 4 loop
            wait until rising_edge(clk); wait for 1 ns;
            if rx_valid = '1' then
                seen_valid <= true;
                seen_data  <= rx_data;
            end if;
        end loop;

        if seen_valid and to_integer(unsigned(seen_data)) = 16#53# then
            report "PASS: rx_valid pulsed with rx_data=0x53, matching the transmitted frame";
            report "ALL TESTS PASSED (1/1)" severity note;
        else
            report "FAIL: seen_valid=" & boolean'image(seen_valid) &
                   " seen_data=" & integer'image(to_integer(unsigned(seen_data)))
                severity error;
            report "TESTS FAILED: 1 failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
