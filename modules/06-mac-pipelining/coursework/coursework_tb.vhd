library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity mac_pipelined_valid_tb is
end entity mac_pipelined_valid_tb;

architecture sim of mac_pipelined_valid_tb is
    signal clk       : std_logic := '0';
    signal clear     : std_logic := '1';
    signal valid_in  : std_logic := '0';
    signal a, b      : std_logic_vector(7 downto 0) := (others => '0');
    signal acc       : std_logic_vector(23 downto 0);
    signal valid_out : std_logic;
    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.mac_pipelined_valid
        generic map (DATA_WIDTH => 8, ACC_WIDTH => 24)
        port map (clk => clk, clear => clear, valid_in => valid_in, a => a, b => b,
                   acc => acc, valid_out => valid_out);

    stim: process
        procedure check(expected_acc : integer; expected_valid : std_logic; msg : string) is
        begin
            if to_integer(signed(acc)) = expected_acc and valid_out = expected_valid then
                report "PASS: " & msg & "  acc=" & integer'image(to_integer(signed(acc))) &
                       " valid_out=" & std_logic'image(valid_out);
                pass_count <= pass_count + 1;
            else
                report "FAIL: " & msg & "  expected acc=" & integer'image(expected_acc) &
                       " valid=" & std_logic'image(expected_valid) &
                       "  got acc=" & integer'image(to_integer(signed(acc))) &
                       " valid=" & std_logic'image(valid_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end procedure;
    begin
        -- edge 1: clear pulse
        clear <= '1'; valid_in <= '0'; a <= std_logic_vector(to_signed(0, 8)); b <= std_logic_vector(to_signed(0, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(0, '0', "after clear");
        clear <= '0';

        -- edge 2: first valid input (2*3=6)
        valid_in <= '1'; a <= std_logic_vector(to_signed(2, 8)); b <= std_logic_vector(to_signed(3, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(0, '0', "one cycle after first valid input - not arrived yet");

        -- edge 3: second valid input (4*5=20); first product lands, valid_out should pulse
        valid_in <= '1'; a <= std_logic_vector(to_signed(4, 8)); b <= std_logic_vector(to_signed(5, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(6, '1', "first product arrived, valid_out correctly high");

        -- edge 4: garbage, valid_in=0; second product lands
        valid_in <= '0'; a <= std_logic_vector(to_signed(99, 8)); b <= std_logic_vector(to_signed(99, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(26, '1', "second product arrived: 6+20=26, valid_out high");

        -- edge 5: third valid input (1*1=1); the garbage cycle arrives now, correctly NOT valid
        valid_in <= '1'; a <= std_logic_vector(to_signed(1, 8)); b <= std_logic_vector(to_signed(1, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(26, '0', "garbage cycle arrived but was invalid - acc unchanged, valid_out low");

        -- edge 6: idle; third product finally lands
        valid_in <= '0'; a <= std_logic_vector(to_signed(0, 8)); b <= std_logic_vector(to_signed(0, 8));
        wait until rising_edge(clk); wait for 1 ns;
        check(27, '1', "third product arrived: 26+1=27, valid_out high - final total");

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        -- Ends the simulation. Without this the free-running clock above
        -- keeps generating events forever, so `run all` never returns --
        -- the testbench passes and then hangs. std.env.stop is the
        -- VHDL-2008 way to say "the test is over".
        std.env.stop;
        wait;
    end process;
end architecture sim;
