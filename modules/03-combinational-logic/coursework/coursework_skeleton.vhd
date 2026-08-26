-- ============================================================
-- COURSEWORK: Structural 4-bit Ripple-Carry Adder
-- Module 3 - Entities, Architectures & Combinational Logic
--
-- Fill in the three design units below. Do not edit coursework_tb.vhd.
-- See the app (Coursework tab) for the full spec.
-- Target time: ~30 minutes.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

-- ------------------------------------------------------------
-- 1) half_adder
--    a, b -> sum, carry
--    (write this with plain concurrent assignments)
-- ------------------------------------------------------------
entity half_adder is
    port (
        a, b : in  std_logic;
        sum, carry : out std_logic
    );
end entity half_adder;

architecture dataflow of half_adder is
begin
    -- TODO: sum  <= ...
  sum <= a xor b;
    -- TODO: carry <= ...
  carry <= a and b;
end architecture dataflow;


-- ------------------------------------------------------------
-- 2) full_adder
--    a, b, cin -> sum, cout
--    MUST be built structurally: instantiate TWO half_adders
--    and an OR gate. Do not write sum/cout as direct boolean
--    expressions here - that defeats the point of the exercise.
-- ------------------------------------------------------------
library ieee;
use ieee.std_logic_1164.all;

entity full_adder is
    port (
        a, b, cin : in  std_logic;
        sum, cout : out std_logic
    );
end entity full_adder;

architecture structural of full_adder is

    -- TODO: declare the half_adder component here
    -- component half_adder is
    --     port ( ... );
    -- end component;

    -- TODO: declare internal signals to wire the two half-adders
    -- and the OR gate together (e.g. sum1, carry1, carry2)

begin

    -- TODO: instantiate half_adder #1 (adds a, b)
    -- ha1: half_adder port map ( ... );

    -- TODO: instantiate half_adder #2 (adds ha1's sum output with cin)
    -- ha2: half_adder port map ( ... );

    -- TODO: cout <= carry1 or carry2   (via an OR gate, structurally or as a
    --       concurrent assignment - a single 2-input OR is fine standalone)

end architecture structural;


-- ------------------------------------------------------------
-- 3) ripple_adder4
--    a(3:0), b(3:0), cin -> sum(3:0), cout
--    Instantiate FOUR full_adders, chaining the carry from
--    bit 0 through to bit 3.
-- ------------------------------------------------------------
library ieee;
use ieee.std_logic_1164.all;

entity ripple_adder4 is
    port (
        a, b : in  std_logic_vector(3 downto 0);
        cin  : in  std_logic;
        sum  : out std_logic_vector(3 downto 0);
        cout : out std_logic
    );
end entity ripple_adder4;

architecture structural of ripple_adder4 is

    -- TODO: declare the full_adder component here

    -- TODO: declare an internal carry-chain signal, e.g.
    -- signal carry_chain : std_logic_vector(3 downto 0);
    -- (carry_chain(0) = carry out of bit 0, etc. - you decide the indexing,
    --  just be consistent and wire cin/cout correctly at the ends)

begin

    -- TODO: instantiate fa0..fa3, generate statement is also fine if you
    -- want to try VHDL-2008 "for ... generate" instead of four literal
    -- instantiations - either is acceptable for this exercise.

    -- TODO: cout <= carry_chain(3);  (or whichever signal is the final carry)

end architecture structural;