library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity axis_counter_source_tb is
end entity axis_counter_source_tb;

architecture sim of axis_counter_source_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal m_tready : std_logic := '0';
    signal m_tvalid : std_logic;
    signal m_tdata  : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.axis_counter_source
        generic map (DATA_WIDTH => 8)
        port map (clk => clk, reset => reset, m_tready => m_tready, m_tvalid => m_tvalid, m_tdata => m_tdata);

    stim: process
        procedure check(expected : integer; msg : string) is
        begin
            if to_integer(unsigned(m_tdata)) = expected then
                report "PASS: " & msg & "  tdata=" & integer'image(to_integer(unsigned(m_tdata)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected=" & integer'image(expected) &
                       " got=" & integer'image(to_integer(unsigned(m_tdata)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';

        -- keep downstream NOT ready for a few cycles — data must hold at 0
        m_tready <= '0';
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "tready=0, holding");
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "tready=0, still holding");
        wait until rising_edge(clk); wait for 1 ns;
        check(0, "tready=0, still holding after 3 stalled cycles");

        -- now allow transfers — should advance one per cycle
        m_tready <= '1';
        wait until rising_edge(clk); wait for 1 ns;
        check(1, "tready=1, first transfer accepted, advanced to 1");
        wait until rising_edge(clk); wait for 1 ns;
        check(2, "tready=1, advanced to 2");
        wait until rising_edge(clk); wait for 1 ns;
        check(3, "tready=1, advanced to 3");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
