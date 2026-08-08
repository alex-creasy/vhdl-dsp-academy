-- ============================================================
-- REFERENCE SOLUTION - Structural 4-bit Ripple-Carry Adder
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- This is here for after, or if you get properly stuck.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;

-- ------------------------------------------------------------
-- 1) half_adder
-- ------------------------------------------------------------
entity half_adder is
    port (
        a, b : in  std_logic;
        sum, carry : out std_logic
    );
end entity half_adder;

architecture dataflow of half_adder is
begin
    sum   <= a xor b;
    carry <= a and b;
end architecture dataflow;


-- ------------------------------------------------------------
-- 2) full_adder - structural, from two half_adders + OR gate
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

    component half_adder is
        port (
            a, b : in  std_logic;
            sum, carry : out std_logic
        );
    end component;

    signal sum1, carry1, carry2 : std_logic;

begin

    ha1: half_adder port map (a => a, b => b, sum => sum1, carry => carry1);
    ha2: half_adder port map (a => sum1, b => cin, sum => sum, carry => carry2);

    cout <= carry1 or carry2;

end architecture structural;


-- ------------------------------------------------------------
-- 3) ripple_adder4 - four full_adders, carry chained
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

    component full_adder is
        port (
            a, b, cin : in  std_logic;
            sum, cout : out std_logic
        );
    end component;

    signal carry_chain : std_logic_vector(3 downto 0);

begin

    fa0: full_adder port map (a => a(0), b => b(0), cin => cin,           sum => sum(0), cout => carry_chain(0));
    fa1: full_adder port map (a => a(1), b => b(1), cin => carry_chain(0), sum => sum(1), cout => carry_chain(1));
    fa2: full_adder port map (a => a(2), b => b(2), cin => carry_chain(1), sum => sum(2), cout => carry_chain(2));
    fa3: full_adder port map (a => a(3), b => b(3), cin => carry_chain(2), sum => sum(3), cout => carry_chain(3));

    cout <= carry_chain(3);

end architecture structural;

-- ------------------------------------------------------------
-- Alternative for step 3 using VHDL-2008 generate (worth comparing
-- once you've got the explicit version working - same result, scales
-- better, and previews the 'for...generate' pattern you'll reuse
-- constantly in the DSP modules for taps/stages):
--
-- architecture structural_generate of ripple_adder4 is
--     component full_adder is
--         port ( a, b, cin : in std_logic; sum, cout : out std_logic );
--     end component;
--     signal carry_chain : std_logic_vector(4 downto 0);
-- begin
--     carry_chain(0) <= cin;
--     gen_fa: for i in 0 to 3 generate
--         fa: full_adder port map (
--             a => a(i), b => b(i), cin => carry_chain(i),
--             sum => sum(i), cout => carry_chain(i+1)
--         );
--     end generate;
--     cout <= carry_chain(4);
-- end architecture structural_generate;
-- ------------------------------------------------------------
