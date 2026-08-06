-- ============================================================
-- Self-checking testbench template.
-- Copy this into a new module's coursework/ folder and adapt.
-- Pattern: drive inputs, wait, compare against expected, report
-- PASS/FAIL per vector, tally, and end with a clear final summary
-- so a "did it work" answer is visible from the transcript alone.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity TB_ENTITY_NAME_tb is
end entity TB_ENTITY_NAME_tb;

architecture sim of TB_ENTITY_NAME_tb is
    -- TODO: declare DUT signals here

    signal pass_count, fail_count : integer := 0;
begin

    -- dut: entity work.TB_ENTITY_NAME
    --     port map ( ... );

    stim: process
        -- TODO: a `check(...)` procedure like the one in
        -- coursework_tb.vhd is a good pattern to reuse: drive
        -- inputs, wait, compare, report, increment pass/fail counts.
    begin
        -- TODO: test vectors here

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;

end architecture sim;
