library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Streams 0,1,2,... and checks that what comes out is what went in
-- exactly IMG_WIDTH cycles earlier.

entity line_buffer_tb is
end entity line_buffer_tb;

architecture sim of line_buffer_tb is
    constant DW : integer := 8;
    constant W  : integer := 6;
    constant N  : integer := 20;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal en    : std_logic := '0';
    signal d_in  : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal d_out : std_logic_vector(DW-1 downto 0);

    signal pass_count, fail_count : integer := 0;
begin
    clk <= not clk after 5 ns;

    dut: entity work.line_buffer
        generic map (DATA_WIDTH => DW, IMG_WIDTH => W)
        port map (clk => clk, reset => reset, en => en, d_in => d_in, d_out => d_out);

    stim: process
        variable ok : boolean := true;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        en    <= '1';

        for i in 0 to N-1 loop
            d_in <= std_logic_vector(to_unsigned(i, DW));
            wait until rising_edge(clk); wait for 1 ns;
            -- After the edge that consumed pixel i, d_out holds the
            -- pixel from W cycles earlier: i-W. Before that it is still
            -- the initial zeros, which is not what we are testing.
            if i >= W then
                if to_integer(unsigned(d_out)) /= i - W then
                    report "FAIL: at input " & integer'image(i) & " expected " &
                           integer'image(i - W) & " got " &
                           integer'image(to_integer(unsigned(d_out))) severity error;
                    ok := false;
                end if;
            end if;
        end loop;
        en <= '0';

        if ok then
            report "PASS: output tracks the input delayed by " & integer'image(W);
            pass_count <= pass_count + 1;
        else
            fail_count <= fail_count + 1;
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
