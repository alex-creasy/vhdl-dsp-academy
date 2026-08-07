library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Sends 0xA5 through the loopback and confirms it comes back out rx_valid/
-- rx_data unchanged. Cycle-accurate model (mirroring the RTL's own FSM
-- thresholds) confirms rx_valid pulses by clock edge 39 after tx_start is
-- asserted for this CLKS_PER_BIT=4 configuration; 60 edges is a safe margin.

entity uart_loopback_coursework_tb is
end entity uart_loopback_coursework_tb;

architecture sim of uart_loopback_coursework_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal tx_start : std_logic := '0';
    signal tx_data  : std_logic_vector(7 downto 0) := x"A5";
    signal rx_data  : std_logic_vector(7 downto 0);
    signal rx_valid : std_logic;

    signal seen_valid : boolean := false;
    signal seen_data  : std_logic_vector(7 downto 0) := (others => '0');
begin
    clk <= not clk after 5 ns;

    dut: entity work.uart_loopback_coursework
        generic map (CLKS_PER_BIT => 4)
        port map (clk => clk, reset => reset, tx_start => tx_start,
                   tx_data => tx_data, rx_data => rx_data, rx_valid => rx_valid);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        tx_start <= '1';
        wait until rising_edge(clk);
        tx_start <= '0';

        for i in 0 to 59 loop
            wait until rising_edge(clk); wait for 1 ns;
            if rx_valid = '1' then
                seen_valid <= true;
                seen_data  <= rx_data;
            end if;
        end loop;

        if seen_valid and to_integer(unsigned(seen_data)) = 16#A5# then
            report "PASS: loopback recovered 0xA5 exactly as sent";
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
