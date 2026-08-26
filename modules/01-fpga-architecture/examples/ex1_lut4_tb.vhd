library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Exhaustive: all sixteen input combinations, checked against the
-- function the INIT value claims to implement.
--
-- Testing every possible input is a luxury, and Module 6 will set out
-- when it is available to you. The rule is simply whether the input
-- space is small enough to walk: sixteen cases is as small as it gets,
-- and where you can do this, no cleverer test is worth writing.

entity lut4_tb is
end entity lut4_tb;

architecture sim of lut4_tb is
    -- (a AND b) OR (c XOR d), with a=i(0), b=i(1), c=i(2), d=i(3).
    constant INIT_VAL : natural := 36856;   -- 0x8FF8

    signal i : std_logic_vector(3 downto 0) := (others => '0');
    signal o : std_logic;

    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    constant expected : int_array(0 to 15) :=
        (0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1);
begin
    dut: entity work.lut4
        generic map (INIT => INIT_VAL)
        port map (i => i, o => o);

    stim: process
        variable ok  : boolean := true;
        variable got : integer;
    begin
        for idx in 0 to 15 loop
            i <= std_logic_vector(to_unsigned(idx, 4));
            wait for 10 ns;

            if o = '1' then got := 1; else got := 0; end if;
            if got /= expected(idx) then
                report "FAIL: inputs " & integer'image(idx) & " expected " &
                       integer'image(expected(idx)) & " got " & integer'image(got)
                    severity error;
                ok := false;
            end if;
        end loop;

        if ok then
            report "PASS: all 16 input combinations match (a AND b) OR (c XOR d)";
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
