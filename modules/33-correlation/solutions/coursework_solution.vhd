-- ============================================================
-- REFERENCE SOLUTION - matched filter for a Barker-7 code
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- Seven adds, no multiplier, and it finds a known pattern in a stream
-- with a peak seven times the sidelobes.
--
-- Both forms of the sum are below. The generic loop is what you would
-- write; the explicit add/subtract underneath is the same thing with
-- the multiplication removed by hand, so you can see that a correlator
-- against a +/-1 code contains no multiplication at all.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity barker_correlator is
    generic (
        W : integer := 8;
        N : integer := 7
    );
    port (
        clk    : in  std_logic;
        reset  : in  std_logic;
        x_in   : in  std_logic_vector(W-1 downto 0);
        corr   : out std_logic_vector(W+3 downto 0);
        detect : out std_logic
    );
end entity barker_correlator;

architecture rtl of barker_correlator is
    type code_t is array (0 to 6) of integer;
    constant H : code_t := (-1,  1, -1, -1,  1,  1,  1);   -- Barker-7 reversed

    type delay_t is array (0 to 6) of signed(W-1 downto 0);
    signal d : delay_t := (others => (others => '0'));

    signal acc : signed(W+3 downto 0);
    constant THRESHOLD : integer := 5;
begin

    process (clk)
    begin
        if rising_edge(clk) then
            if reset = '1' then
                d <= (others => (others => '0'));
            else
                d(0) <= signed(x_in);
                for k in 1 to N-1 loop
                    d(k) <= d(k-1);
                end loop;
            end if;
        end if;
    end process;

    -- The correlation. Written as a loop over the coefficients, which
    -- reads clearly and elaborates to exactly the adds and subtracts
    -- spelled out in the comment below -- because every H(k) is +/-1
    -- and a multiply by a constant +/-1 is not a multiply.
    --
    --   acc = -d0 + d1 - d2 - d3 + d4 + d5 + d6
    --
    -- Seven terms, six adder inputs, no DSP block. Check the utilisation
    -- report (Module 27) if you want to see that stated by the tool
    -- rather than by me.
    process (d)
        variable a : signed(W+3 downto 0);
    begin
        a := (others => '0');
        for k in 0 to N-1 loop
            if H(k) = 1 then
                a := a + resize(d(k), W+4);
            else
                a := a - resize(d(k), W+4);
            end if;
        end loop;
        acc <= a;
    end process;

    corr <= std_logic_vector(acc);

    -- A threshold, not an equality. Requiring exactly N works in
    -- simulation and fails on the first real signal, because real
    -- samples are never exactly +/-1. At 5 of 7 this still detects a
    -- code with one symbol corrupted, which is the entire reason for
    -- using a code rather than comparing against a constant.
    detect <= '1' when acc >= THRESHOLD else '0';

end architecture rtl;
