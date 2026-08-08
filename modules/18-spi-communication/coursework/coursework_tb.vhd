library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Master sends 0x5A while the slave has 0xC3 preloaded. A coupled
-- cycle-accurate Python model of both FSMs together (mirroring exactly
-- how the wires connect) confirms the full-duplex swap completes at
-- clock edge 32 after the start pulse: master_rx_data lands 0xC3 (the
-- slave's preload) and slave_rx_data lands 0x5A (the master's tx_data) -
-- both bytes crossing in the same 8 clocks.

entity spi_loopback_coursework_tb is
end entity spi_loopback_coursework_tb;

architecture sim of spi_loopback_coursework_tb is
    signal clk            : std_logic := '0';
    signal reset          : std_logic := '1';
    signal start          : std_logic := '0';
    signal tx_data        : std_logic_vector(7 downto 0) := x"5A";
    signal preload_data   : std_logic_vector(7 downto 0) := x"C3";
    signal master_rx_data : std_logic_vector(7 downto 0);
    signal slave_rx_data  : std_logic_vector(7 downto 0);
    signal busy           : std_logic;
begin
    clk <= not clk after 5 ns;

    dut: entity work.spi_loopback_coursework
        port map (clk => clk, reset => reset, start => start, tx_data => tx_data,
                   preload_data => preload_data, master_rx_data => master_rx_data,
                   slave_rx_data => slave_rx_data, busy => busy);

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        start <= '1';
        wait until rising_edge(clk);
        start <= '0';

        for i in 0 to 35 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if to_integer(unsigned(master_rx_data)) = 16#C3# then
            report "PASS: master_rx_data=0xC3 - recovered the slave's preloaded byte";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected master_rx_data=0xC3, got " & integer'image(to_integer(unsigned(master_rx_data)))
                severity error;
            fail_count := fail_count + 1;
        end if;

        if to_integer(unsigned(slave_rx_data)) = 16#5A# then
            report "PASS: slave_rx_data=0x5A - recovered the master's transmitted byte";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected slave_rx_data=0x5A, got " & integer'image(to_integer(unsigned(slave_rx_data)))
                severity error;
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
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
