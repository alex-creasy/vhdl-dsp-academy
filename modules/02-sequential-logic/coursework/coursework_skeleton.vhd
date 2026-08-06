-- ============================================================
-- COURSEWORK: 4-bit Universal Shift Register
-- Module 02 — Signals, Processes & Sequential Logic
--
-- Fill in the TODOs below. Do not edit coursework_tb.vhd.
-- See the app (Coursework tab) for the full spec.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

entity universal_shift_reg4 is
    port (
        clk         : in  std_logic;
        reset       : in  std_logic;                      -- synchronous, active-high, clears q to "0000"
        mode        : in  std_logic_vector(1 downto 0);    -- 00=hold, 01=shift right, 10=shift left, 11=parallel load
        serial_in   : in  std_logic;                       -- new bit for shift right (enters MSB) / shift left (enters LSB)
        parallel_in : in  std_logic_vector(3 downto 0);
        q           : out std_logic_vector(3 downto 0)
    );
end entity universal_shift_reg4;

architecture rtl of universal_shift_reg4 is
    signal q_i : std_logic_vector(3 downto 0);
begin

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                q_i <= "0000";
            else
                case mode is
                    when "00" =>
                        -- TODO: hold — q_i stays the same
                        null;

                    when "01" =>
                        -- TODO: shift right — serial_in enters the MSB (bit 3),
                        -- every other bit moves one position toward bit 0,
                        -- old bit 0 is discarded.
                        -- Hint: q_i <= serial_in & q_i(3 downto 1);
                        null;

                    when "10" =>
                        -- TODO: shift left — serial_in enters the LSB (bit 0),
                        -- every other bit moves one position toward bit 3,
                        -- old bit 3 is discarded.
                        null;

                    when others =>  -- "11"
                        -- TODO: parallel load — q_i <= parallel_in
                        null;
                end case;
            end if;
        end if;
    end process;

    q <= q_i;

end architecture rtl;
