library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Feeds x = 1,2,3,4,5,6,7,8 with R=4. Expected outputs (see the boxcar
-- equivalence noted in the coursework spec): 1+2+3+4=10 at edge 4, then
-- 5+6+7+8=26 at edge 8 — with valid_out high only on those two edges.

entity cic_decimator_tb is
end entity cic_decimator_tb;

architecture sim of cic_decimator_tb is
    signal clk       : std_logic := '0';
    signal reset     : std_logic := '1';
    signal x_in      : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out     : std_logic_vector(15 downto 0);
    signal valid_out : std_logic;
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    constant inputs        : int_array(0 to 7) := (1, 2, 3, 4, 5, 6, 7, 8);
    constant expected_y    : int_array(0 to 7) := (0, 0, 0, 10, 10, 10, 10, 26);
    type bit_array is array (natural range <>) of std_logic;
    constant expected_valid : bit_array(0 to 7) := ('0','0','0','1','0','0','0','1');
begin
    clk <= not clk after 5 ns;

    dut: entity work.cic_decimator
        generic map (DATA_WIDTH => 8, ACC_WIDTH => 16, R => 4)
        port map (clk => clk, reset => reset, x_in => x_in, y_out => y_out, valid_out => valid_out);

    stim: process
    begin
        wait until rising_edge(clk); wait for 1 ns;  -- reset pulse
        reset <= '0';

        for i in 0 to 7 loop
            x_in <= std_logic_vector(to_signed(inputs(i), 8));
            wait until rising_edge(clk); wait for 1 ns;

            if to_integer(signed(y_out)) = expected_y(i) and valid_out = expected_valid(i) then
                report "PASS: edge " & integer'image(i+1) & "  y=" & integer'image(to_integer(signed(y_out))) &
                       " valid=" & std_logic'image(valid_out);
                pass_count <= pass_count + 1;
            else
                report "FAIL: edge " & integer'image(i+1) &
                       "  expected y=" & integer'image(expected_y(i)) & " valid=" & std_logic'image(expected_valid(i)) &
                       "  got y=" & integer'image(to_integer(signed(y_out))) & " valid=" & std_logic'image(valid_out)
                    severity error;
                fail_count <= fail_count + 1;
            end if;
        end loop;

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
