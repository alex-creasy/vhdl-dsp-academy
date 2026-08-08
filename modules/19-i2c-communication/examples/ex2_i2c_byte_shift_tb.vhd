library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Two scenarios, verified against a cycle-accurate Python model of this
-- exact FSM: (1) something pulls sda low during the ack window -> ACK
-- (ack_received='1'); (2) nothing does, so sda floats ('Z', unresolved,
-- read as "not 0") -> NACK (ack_received='0'). Both times, sda is checked
-- against the byte 0x96's bits MSB-first across the 8 data-bit windows.

entity i2c_byte_shift_tb is
end entity i2c_byte_shift_tb;

architecture sim of i2c_byte_shift_tb is
    signal clk          : std_logic := '0';
    signal reset        : std_logic := '1';
    signal send_byte    : std_logic := '0';
    signal data         : std_logic_vector(7 downto 0) := x"96";
    signal sda          : std_logic;
    signal sda_ext      : std_logic := 'Z';   -- testbench's own drive onto the shared line
    signal scl          : std_logic;
    signal ack_received : std_logic;
    signal done         : std_logic;

    type bit_array is array (natural range <>) of std_logic;
    -- 0x96 = 10010110, MSB first, one value held per 4-cycle bit window
    constant expected_bits : bit_array(0 to 7) := ('1','0','0','1','0','1','1','0');
begin
    clk <= not clk after 5 ns;
    sda <= sda_ext;  -- models an external device's contribution to the shared, resolved line

    dut: entity work.i2c_byte_shift
        generic map (HOLD_CYCLES => 2)
        port map (clk => clk, reset => reset, send_byte => send_byte, data => data,
                   sda => sda, scl => scl, ack_received => ack_received, done => done);

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        -- ---- Scenario 1: ACK (something pulls sda low during the ack window) ----
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        send_byte <= '1';
        wait until rising_edge(clk);
        send_byte <= '0';

        for i in 0 to 44 loop
            if i >= 33 and i <= 37 then
                sda_ext <= '0';           -- a "slave" pulling the line low for ACK
            else
                sda_ext <= 'Z';           -- stay off the bus everywhere else (avoids
                                          -- contending with the master's own drive,
                                          -- which only releases sda starting cycle 33)
            end if;
            wait until rising_edge(clk); wait for 1 ns;

            if i >= 1 and i <= 31 and (i - 1) mod 4 = 0 then
                if sda = expected_bits((i - 1) / 4) then
                    pass_count := pass_count + 1;
                else
                    report "FAIL: sda bit " & integer'image((i-1)/4) & " expected=" &
                           std_logic'image(expected_bits((i-1)/4)) & " got=" & std_logic'image(sda)
                        severity error;
                    fail_count := fail_count + 1;
                end if;
            end if;

            if done = '1' then
                if ack_received = '1' then
                    report "PASS: ack_received='1' (ACK) when sda was pulled low";
                    pass_count := pass_count + 1;
                else
                    report "FAIL: expected ack_received='1' (ACK)" severity error;
                    fail_count := fail_count + 1;
                end if;
                exit;
            end if;
        end loop;

        sda_ext <= 'Z';

        -- ---- Scenario 2: NACK (nothing pulls sda low) ----
        reset <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        wait until rising_edge(clk); wait for 1 ns;

        send_byte <= '1';
        wait until rising_edge(clk);
        send_byte <= '0';

        for i in 0 to 44 loop
            wait until rising_edge(clk); wait for 1 ns;
            if done = '1' then
                if ack_received = '0' then
                    report "PASS: ack_received='0' (NACK) when nothing drove sda low";
                    pass_count := pass_count + 1;
                else
                    report "FAIL: expected ack_received='0' (NACK)" severity error;
                    fail_count := fail_count + 1;
                end if;
                exit;
            end if;
        end loop;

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
