library ieee;
use ieee.std_logic_1164.all;

entity moore_101_detector_tb is
end entity moore_101_detector_tb;

architecture sim of moore_101_detector_tb is
    signal clk      : std_logic := '0';
    signal reset    : std_logic := '1';
    signal bit_in   : std_logic := '0';
    signal detected : std_logic;
    signal pass_count, fail_count : integer := 0;

    type bit_array is array (natural range <>) of std_logic;

    -- same input stream as the Mealy example: 1,0,1,0,1,1,0,1,0,0,1
    -- "101" appears (overlapping) ending at bit indices 3, 5, 8
    constant bits     : bit_array(1 to 11) := ('1','0','1','0','1','1','0','1','0','0','1');
    constant expected : bit_array(1 to 11) := ('0','0','1','0','1','0','0','1','0','0','0');
begin
    clk <= not clk after 5 ns;  -- 10 ns period

    dut: entity work.moore_101_detector
        port map (clk => clk, reset => reset, bit_in => bit_in, detected => detected);

    stim: process
    begin
        -- synchronous reset, one clock edge to take effect
        reset <= '1'; bit_in <= '0';
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in 1 to 11 loop
            bit_in <= bits(i);
            wait until rising_edge(clk);  -- this edge processes bit i
            wait for 1 ns;                -- let the registered output settle

            if detected = expected(i) then
                report "PASS: after bit " & integer'image(i) & " (" & std_logic'image(bits(i)) &
                       ") -> detected=" & std_logic'image(detected);
                pass_count <= pass_count + 1;
            else
                report "FAIL: after bit " & integer'image(i) & " (" & std_logic'image(bits(i)) &
                       ") -> expected detected=" & std_logic'image(expected(i)) &
                       " got=" & std_logic'image(detected)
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
