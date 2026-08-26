library ieee;
use ieee.std_logic_1164.all;

-- Rather than pre-computing an exact cycle number for the ack window
-- (fragile across three layered FSMs), this testbench REACTS to the bus:
-- the moment it observes sda go to 'Z' (Example 2 releasing it for the ack
-- bit), it latches low and stays there - always well before the actual
-- sampling instant, since Example 2 releases a full bit-period before it
-- samples. This is robust to exactly how many cycles the full sequence
-- takes.

entity i2c_transaction_coursework_tb is
end entity i2c_transaction_coursework_tb;

architecture sim of i2c_transaction_coursework_tb is
    signal clk          : std_logic := '0';
    signal reset        : std_logic := '1';
    signal begin_tx     : std_logic := '0';
    signal tx_byte      : std_logic_vector(7 downto 0) := x"A0";
    signal sda          : std_logic;
    signal ack_received : std_logic;
    signal tx_done      : std_logic;

    signal saw_release : boolean := false;
    signal sda_ext      : std_logic := 'Z';
begin
    clk <= not clk after 5 ns;
    sda <= sda_ext;

    monitor: process (sda)
    begin
        if sda = 'Z' and not saw_release then
            saw_release <= true;
        end if;
    end process;
    sda_ext <= '0' when saw_release else 'Z';

    dut: entity work.i2c_transaction_coursework
        generic map (START_DELAY => 4)
        port map (clk => clk, reset => reset, begin_tx => begin_tx, tx_byte => tx_byte,
                   sda => sda, ack_received => ack_received, tx_done => tx_done);

    stim: process
        variable cycles : integer := 0;
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        begin_tx <= '1';
        wait until rising_edge(clk);
        begin_tx <= '0';

        cycles := 0;
        while tx_done /= '1' and cycles < 80 loop
            wait until rising_edge(clk); wait for 1 ns;
            cycles := cycles + 1;
        end loop;

        if tx_done = '1' then
            report "PASS: tx_done pulsed within " & integer'image(cycles) & " cycles";
            pass_count := pass_count + 1;
        else
            report "FAIL: tx_done never pulsed within 80 cycles" severity error;
            fail_count := fail_count + 1;
        end if;

        if ack_received = '1' then
            report "PASS: ack_received='1' - the released ack bit was correctly pulled low and sampled";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected ack_received='1'" severity error;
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
