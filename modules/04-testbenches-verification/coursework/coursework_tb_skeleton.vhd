-- ============================================================
-- COURSEWORK: Write an Exhaustive, Golden-Model Testbench
-- Module 04 - Testbenches & Verification Fundamentals
--
-- Unlike previous modules, the DUT (priority_encoder4.vhd, in this same
-- folder) is already complete and correct - YOUR job is to write the
-- testbench itself, using the two techniques from this module's examples:
--   1) an exhaustive loop covering the whole input space (only 16
--      combinations here - entirely feasible to test all of them)
--   2) a golden-model function that independently computes the expected
--      result, rather than duplicating the DUT's own if/else chain
--
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity priority_encoder4_tb is
end entity priority_encoder4_tb;

architecture sim of priority_encoder4_tb is
    signal d     : std_logic_vector(3 downto 0) := (others => '0');
    signal code  : std_logic_vector(1 downto 0);
    signal valid : std_logic;
    signal pass_count, fail_count : integer := 0;

    -- TODO: declare a golden-model function here. Suggested signature -
    -- returns 3 bits packed together: result(2 downto 1) = expected code,
    -- result(0) = expected valid, so it can be compared in one go against
    -- (code & valid) from the DUT.
    --
    -- subtype result3_t is std_logic_vector(2 downto 0);
    -- function golden_model(d_val : std_logic_vector(3 downto 0)) return result3_t is
    -- begin
    --     if    d_val(3) = '1' then return "111";
    --     elsif d_val(2) = '1' then return "1??";  -- fill in the rest
    --     ...
    --     else                      return "000";
    --     end if;
    -- end function;

begin
    dut: entity work.priority_encoder4
        port map (d => d, code => code, valid => valid);

    stim: process
        -- TODO: a variable to hold the golden model's result each iteration,
        -- e.g. variable expected : std_logic_vector(2 downto 0);
    begin
        -- TODO: for i in 0 to 15 loop
        --   drive d with the 4-bit representation of i
        --     (hint: std_logic_vector(to_unsigned(i, 4)))
        --   wait for a short settle time (combinational DUT, no clock)
        --   compute `expected` via your golden_model function
        --   compare (code & valid) against expected; report PASS/FAIL;
        --   tally pass_count / fail_count
        -- end loop;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/16)" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing" severity error;
        end if;
        wait;
    end process;
end architecture sim;
