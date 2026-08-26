library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for sum4. Don't edit.
--
-- Streams 1..12 in through a producer that holds each value until it is
-- accepted, and out through a consumer that is ready only 2 cycles in
-- every 5. Expect three sums: 1+2+3+4=10, 5+6+7+8=26, 9+10+11+12=42.
--
-- The stalling consumer is the whole point. A controller that drops
-- in_ready at the wrong moment, or withdraws out_valid before it is
-- taken, passes easily against a consumer that is always ready and
-- fails here.

entity sum4_tb is
end entity sum4_tb;

architecture sim of sum4_tb is
    constant DW : integer := 8;
    constant N  : integer := 12;

    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal in_valid  : std_logic := '0';
    signal in_ready  : std_logic;
    signal in_data   : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal out_valid : std_logic;
    signal out_ready : std_logic := '0';
    signal out_data  : std_logic_vector(DW+1 downto 0);

    signal recv_count : integer := 0;
    signal values_ok  : std_logic := '1';
    signal hold_ok    : std_logic := '1';
    signal running    : std_logic := '0';

    type int_array is array (natural range <>) of integer;
    constant expected : int_array(0 to 2) := (10, 26, 42);
begin
    clk <= not clk after 5 ns;

    dut: entity work.sum4
        generic map (DATA_WIDTH => DW)
        port map (clk => clk, reset => reset,
                  in_valid => in_valid, in_ready => in_ready, in_data => in_data,
                  out_valid => out_valid, out_ready => out_ready, out_data => out_data);

    -- Both waits are bounded. A skeleton that never raises in_ready would
    -- otherwise spin here forever: the simulation would never end, and the
    -- runner would kill it minutes later with nothing to show. A budget
    -- turns that into an instant, specific complaint. 200 clocks per item
    -- is roughly 7x what a working design needs.
    producer: process
        constant ACCEPT_BUDGET : integer := 200;
        variable guard : integer;
    begin
        in_valid <= '0';
        wait until running = '1' for 2 us;
        for i in 1 to N loop
            in_data  <= std_logic_vector(to_unsigned(i, DW));
            in_valid <= '1';
            guard := 0;
            loop
                wait until rising_edge(clk);
                exit when in_ready = '1';
                guard := guard + 1;
                if guard >= ACCEPT_BUDGET then
                    report "FAIL: in_ready never asserted for item " &
                           integer'image(i) & " within " &
                           integer'image(ACCEPT_BUDGET) & " clocks - the DUT " &
                           "is not accepting data" severity error;
                    in_valid <= '0';
                    wait;
                end if;
            end loop;
        end loop;
        in_valid <= '0';
        wait;
    end process;

    consumer: process
        variable phase : integer := 0;
    begin
        wait until rising_edge(clk);
        if running = '1' then
            if phase < 2 then out_ready <= '1'; else out_ready <= '0'; end if;
            phase := (phase + 1) mod 5;
        end if;
    end process;

    -- Watches for the withdrawal bug: once out_valid is high it must
    -- stay high, with out_data unchanged, until out_ready is seen.
    hold_check: process
        variable was_valid : std_logic := '0';
        variable was_data  : std_logic_vector(DW+1 downto 0) := (others => '0');
        variable was_taken : boolean := false;
    begin
        wait until rising_edge(clk);
        wait for 1 ns;
        if was_valid = '1' and not was_taken then
            if out_valid /= '1' then
                hold_ok <= '0';
                report "FAIL: out_valid was withdrawn before out_ready" severity error;
            elsif out_data /= was_data then
                hold_ok <= '0';
                report "FAIL: out_data changed while waiting for out_ready" severity error;
            end if;
        end if;
        was_taken := (out_valid = '1' and out_ready = '1');
        was_valid := out_valid;
        was_data  := out_data;
    end process;

    monitor: process
    begin
        wait until rising_edge(clk);
        if out_valid = '1' and out_ready = '1' then
            if recv_count <= 2 then
                if to_integer(unsigned(out_data)) /= expected(recv_count) then
                    values_ok <= '0';
                    report "FAIL: sum " & integer'image(recv_count) & " expected=" &
                           integer'image(expected(recv_count)) & " got=" &
                           integer'image(to_integer(unsigned(out_data))) severity error;
                end if;
            end if;
            recv_count <= recv_count + 1;
        end if;
    end process;

    checker: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk);
        reset   <= '0';
        running <= '1';

        for i in 1 to 200 loop
            wait until rising_edge(clk);
        end loop;
        wait for 2 ns;

        if recv_count = 3 then
            report "PASS: three sums came out";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected 3 sums, got " & integer'image(recv_count) severity error;
            fail_count := fail_count + 1;
        end if;

        if values_ok = '1' then
            report "PASS: sums are 10, 26, 42";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if hold_ok = '1' then
            report "PASS: out_valid held steady until each was taken";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" &
                   integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " &
                   integer'image(pass_count) & " passing" severity error;
        end if;
        std.env.stop;
        wait;
    end process;
end architecture sim;
