library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- 6 symbols: 00, 01, 11, 10, 00, 01 -- fed through the mapper then both
-- pulse-shaping filters. Expected I/Q sequences hand-derived by tracking
-- each channel's fir_generic tapped delay line cycle by cycle (same
-- method as Module 11's testbenches, just for two channels in parallel).

entity qpsk_baseband_tb is
end entity qpsk_baseband_tb;

architecture sim of qpsk_baseband_tb is
    signal clk      : std_logic := '0';
    signal bits_in  : std_logic_vector(1 downto 0) := "00";
    signal i_shaped : std_logic_vector(13 downto 0);
    signal q_shaped : std_logic_vector(13 downto 0);
    signal pass_count, fail_count : integer := 0;

    type bits_array is array (natural range <>) of std_logic_vector(1 downto 0);
    type int_array is array (natural range <>) of integer;

    constant symbols  : bits_array(0 to 5) := ("00", "01", "11", "10", "00", "01");
    constant expected_i : int_array(0 to 5) := (100, 100, -200, -200, 200, 200);
    constant expected_q : int_array(0 to 5) := (100, 300, 200, -200, -200, 200);
begin
    clk <= not clk after 5 ns;

    dut: entity work.qpsk_baseband
        port map (clk => clk, bits_in => bits_in, i_shaped => i_shaped, q_shaped => q_shaped);

    stim: process
    begin
        for i in 0 to 5 loop
            bits_in <= symbols(i);
            wait until rising_edge(clk); wait for 1 ns;

            if to_integer(signed(i_shaped)) = expected_i(i) and to_integer(signed(q_shaped)) = expected_q(i) then
                report "PASS: symbol " & integer'image(i+1) & " (" & to_string(symbols(i)) & ")" &
                       "  I=" & integer'image(to_integer(signed(i_shaped))) &
                       " Q=" & integer'image(to_integer(signed(q_shaped)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: symbol " & integer'image(i+1) & " (" & to_string(symbols(i)) & ")" &
                       "  expected I=" & integer'image(expected_i(i)) & " Q=" & integer'image(expected_q(i)) &
                       "  got I=" & integer'image(to_integer(signed(i_shaped))) & " Q=" & integer'image(to_integer(signed(q_shaped)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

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
