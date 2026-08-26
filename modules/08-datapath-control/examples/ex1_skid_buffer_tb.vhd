library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Checks the only property that really matters for a handshake: nothing
-- is lost, nothing is duplicated, and order is preserved -- even when
-- the consumer stalls in the middle of the stream.
--
-- A transfer happens on any edge where valid AND ready are both high.
-- That is the entire contract, and it is what this counts.
--
-- The producer holds each item until it is accepted rather than assuming
-- it was taken. Assuming is the classic testbench bug here: it makes a
-- broken DUT look like it is passing data, because the testbench and the
-- DUT disagree about what happened and only the testbench is counting.

entity skid_buffer_tb is
end entity skid_buffer_tb;

architecture sim of skid_buffer_tb is
    constant DW : integer := 8;
    constant N  : integer := 12;

    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal in_valid  : std_logic := '0';
    signal in_ready  : std_logic;
    signal in_data   : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal out_valid : std_logic;
    signal out_ready : std_logic := '0';
    signal out_data  : std_logic_vector(DW-1 downto 0);

    signal sent_count, recv_count : integer := 0;
    signal order_ok  : std_logic := '1';
    signal running   : std_logic := '0';
begin
    clk <= not clk after 5 ns;

    dut: entity work.skid_buffer
        generic map (DATA_WIDTH => DW)
        port map (clk => clk, reset => reset,
                  in_valid => in_valid, in_ready => in_ready, in_data => in_data,
                  out_valid => out_valid, out_ready => out_ready, out_data => out_data);

    -- Producer: offer 1..N, one at a time, waiting for each to be taken.
    --
    -- Both waits below are bounded. Neither budget is ever reached by a
    -- working skid buffer -- N=12 items at 2-ready-in-5 is about 30
    -- clocks -- but an unfinished or broken DUT that never raises
    -- in_ready would otherwise spin here forever, and "forever" in a
    -- testbench means the simulation never ends and the runner has to
    -- kill it minutes later with nothing useful to show for it. A
    -- bounded wait turns that into an instant, specific complaint.
    producer: process
        constant ACCEPT_BUDGET : integer := 200;   -- clocks per item
        variable guard : integer;
    begin
        in_valid <= '0';
        -- VHDL's own timeout clause: same semantics as before, plus a cap.
        wait until running = '1' for 2 us;
        for i in 1 to N loop
            in_data  <= std_logic_vector(to_unsigned(i, DW));
            in_valid <= '1';
            -- Spin until an edge where the DUT says it accepted.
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
            sent_count <= sent_count + 1;
        end loop;
        in_valid <= '0';
        wait;
    end process;

    -- Consumer: ready for 2 cycles in every 5. A consumer that is always
    -- ready never fills the skid slot and so proves nothing.
    consumer: process
        variable phase : integer := 0;
    begin
        wait until rising_edge(clk);
        if running = '1' then
            if phase < 2 then out_ready <= '1'; else out_ready <= '0'; end if;
            phase := (phase + 1) mod 5;
        end if;
    end process;

    -- Monitor: counts real transfers, and checks they arrive in order.
    monitor: process
    begin
        wait until rising_edge(clk);
        if out_valid = '1' and out_ready = '1' then
            if to_integer(unsigned(out_data)) /= recv_count + 1 then
                order_ok <= '0';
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

        -- N items through a consumer ready 40% of the time, with margin.
        for i in 1 to 200 loop
            wait until rising_edge(clk);
        end loop;
        wait for 1 ns;

        if recv_count = N then
            report "PASS: all " & integer'image(N) & " items came out";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected " & integer'image(N) & " out, got " &
                   integer'image(recv_count) severity error;
            fail_count := fail_count + 1;
        end if;

        if order_ok = '1' then
            report "PASS: in order, nothing lost or duplicated";
            pass_count := pass_count + 1;
        else
            report "FAIL: out of order, or a value was lost or duplicated" severity error;
            fail_count := fail_count + 1;
        end if;

        if sent_count = recv_count then
            report "PASS: accepted = delivered (" & integer'image(sent_count) & ")";
            pass_count := pass_count + 1;
        else
            report "FAIL: accepted " & integer'image(sent_count) & " but delivered " &
                   integer'image(recv_count) severity error;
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
