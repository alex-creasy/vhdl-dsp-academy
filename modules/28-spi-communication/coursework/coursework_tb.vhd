library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Master sends 0x5A while the slave has 0xC3 preloaded. A coupled
-- cycle-accurate model of both FSMs together (mirroring exactly how the
-- wires connect) puts the full-duplex swap at clock edges 33-34 after
-- the start pulse: master_rx_data lands 0xC3 (the slave's preload) and
-- slave_rx_data lands 0x5A (the master's tx_data), both bytes crossing
-- in the same 8 clocks.
--
-- THE TWO ENDS HAVE DIFFERENT SHELF LIVES, and that is the whole reason
-- this file has a capture process.
--
-- master_rx_data is registered on completion, so it sits there for as
-- long as you like. slave_rx_data is the slave's shift register read
-- straight out, and the slave reloads preload_data the instant CS
-- deasserts -- one clock after the last bit lands. So 0x5A exists on
-- exactly two edges and is then overwritten by 0xC3.
--
-- The original version waited 36 edges and then read both. It got 0xC3
-- from the slave and called it a failure, against a design that had
-- done its job correctly. That is a testbench failing a right answer,
-- and it stood until the reference solution was run against it for the
-- first time.
--
-- Latching while `busy` is high is the fix, and it is also what real
-- hardware must do: a value that is only valid during a window has to
-- be captured inside that window, not looked at afterwards.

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

    -- The last value the slave held while the transfer was still live.
    signal slave_rx_seen  : std_logic_vector(7 downto 0) := (others => '0');
begin
    clk <= not clk after 5 ns;

    dut: entity work.spi_loopback_coursework
        port map (clk => clk, reset => reset, start => start, tx_data => tx_data,
                   preload_data => preload_data, master_rx_data => master_rx_data,
                   slave_rx_data => slave_rx_data, busy => busy);

    -- Capture slave_rx_data inside its window of validity. `busy` is high
    -- from the start pulse until the cycle CS deasserts, so the final
    -- value latched here is the byte as it stood on the last edge before
    -- the slave reloaded.
    capture: process (clk)
    begin
        if rising_edge(clk) then
            if busy = '1' then
                slave_rx_seen <= slave_rx_data;
            end if;
        end if;
    end process;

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

        if to_integer(unsigned(slave_rx_seen)) = 16#5A# then
            report "PASS: slave received 0x5A - recovered the master's transmitted byte";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected the slave to receive 0x5A, captured " &
                   integer'image(to_integer(unsigned(slave_rx_seen))) &
                   " (slave_rx_data now reads " &
                   integer'image(to_integer(unsigned(slave_rx_data))) &
                   ", which is the reloaded preload, not what arrived)"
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
