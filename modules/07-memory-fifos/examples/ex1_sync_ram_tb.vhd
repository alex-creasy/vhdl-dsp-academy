library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Verifies the two things that actually catch people out: the one-cycle
-- read latency, and read-first behaviour when a write and a read hit the
-- same address on the same clock edge.

entity sync_ram_tb is
end entity sync_ram_tb;

architecture sim of sync_ram_tb is
    constant DW : integer := 8;
    constant AW : integer := 4;

    signal clk  : std_logic := '0';
    signal we   : std_logic := '0';
    signal addr : std_logic_vector(AW-1 downto 0) := (others => '0');
    signal din  : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal dout : std_logic_vector(DW-1 downto 0);
    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    -- Reads of addresses 0, 1, 2; then the collision edge, which
    -- returns the OLD contents because this RAM is read-first; then a
    -- plain read showing the write did land.
    --
    -- That fourth entry is the point of the whole example. A write-first
    -- RAM would put 99 there instead, from exactly the same testbench --
    -- which is what "know which mode you built" means in practice.
    constant expected : int_array(0 to 4) := (10, 20, 30, 30, 99);
begin
    clk <= not clk after 5 ns;

    dut: entity work.sync_ram
        generic map (DATA_WIDTH => DW, ADDR_WIDTH => AW)
        port map (clk => clk, we => we, addr => addr, din => din, dout => dout);

    stim: process
    begin
        -- Fill addresses 0,1,2 with 10,20,30.
        for i in 0 to 2 loop
            addr <= std_logic_vector(to_unsigned(i, AW));
            din  <= std_logic_vector(to_unsigned(10 * (i + 1), DW));
            we   <= '1';
            wait until rising_edge(clk);
        end loop;
        we <= '0';

        -- Present address 0. Its data appears on the NEXT edge, so this
        -- first wait produces no check -- that gap is the read latency.
        addr <= std_logic_vector(to_unsigned(0, AW));
        wait until rising_edge(clk); wait for 1 ns;

        for i in 0 to 4 loop
            -- Set up the NEXT edge while checking the data that arrived
            -- from the previous one. The two are one cycle apart, and
            -- keeping that straight is most of the work in a testbench
            -- for anything with a registered output.
            case i is
                when 0 => addr <= std_logic_vector(to_unsigned(1, AW));
                when 1 => addr <= std_logic_vector(to_unsigned(2, AW));
                when 2 =>
                    -- Set up the collision: write 99 to address 2 while
                    -- reading it. It happens on the NEXT edge, so its
                    -- result is what check 3 sees.
                    addr <= std_logic_vector(to_unsigned(2, AW));
                    din  <= std_logic_vector(to_unsigned(99, DW));
                    we   <= '1';
                when others =>
                    we <= '0';
            end case;

            if to_integer(unsigned(dout)) = expected(i) then
                report "PASS: check " & integer'image(i) & "  dout=" &
                       integer'image(to_integer(unsigned(dout)));
                pass_count <= pass_count + 1;
            else
                report "FAIL: check " & integer'image(i) & "  expected=" &
                       integer'image(expected(i)) & " got=" &
                       integer'image(to_integer(unsigned(dout)))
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
