library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Checks the four quarter-points of the table. If the scaling, the phase
-- or the address decode is wrong, at least one of these moves.

entity sine_rom_tb is
end entity sine_rom_tb;

architecture sim of sine_rom_tb is
    constant AW : integer := 6;         -- 64 entries
    constant DW : integer := 8;

    signal clk  : std_logic := '0';
    signal addr : std_logic_vector(AW-1 downto 0) := (others => '0');
    signal data : std_logic_vector(DW-1 downto 0);
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    -- 0, quarter, half, three-quarter period.
    constant probe    : int_array(0 to 3) := (0, 16, 32, 48);
    -- sin(0)=0, sin(pi/2)=+1 -> +127, sin(pi)=0, sin(3pi/2)=-1 -> -127.
    constant expected : int_array(0 to 3) := (0, 127, 0, -127);
begin
    clk <= not clk after 5 ns;

    dut: entity work.sine_rom
        generic map (ADDR_WIDTH => AW, DATA_WIDTH => DW)
        port map (clk => clk, addr => addr, data => data);

    stim: process
    begin
        -- Prime the pipeline: present the first address, and let its data
        -- arrive before checking anything.
        addr <= std_logic_vector(to_unsigned(probe(0), AW));
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 3 loop
            if i < 3 then
                addr <= std_logic_vector(to_unsigned(probe(i+1), AW));
            end if;

            if to_integer(signed(data)) = expected(i) then
                report "PASS: index " & integer'image(probe(i)) & "  value=" &
                       integer'image(to_integer(signed(data)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: index " & integer'image(probe(i)) & "  expected=" &
                       integer'image(expected(i)) & " got=" &
                       integer'image(to_integer(signed(data)))
                    severity error;
                fail_count <= fail_count + 1;
            end if;

            wait until rising_edge(clk); wait for 1 ns;
        end loop;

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
