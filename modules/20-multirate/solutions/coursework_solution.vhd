-- ============================================================
-- REFERENCE SOLUTION - polyphase decimate-by-2
-- Try the exercise yourself first (coursework_skeleton.vhd).
--
-- Bit-identical to filtering at the full rate and discarding every
-- second output -- verified over 40 random samples -- while performing
-- 5 multiplies per output instead of 18.
--
-- Note that the even branch's only non-zero coefficient is the centre
-- tap. A synthesis tool will reduce those four multiplies by zero to
-- nothing, so the loop below is written the obvious way and costs what
-- the half-band structure says it should. Writing it out by hand as a
-- single scaled delay would be faster to read and harder to re-target
-- to a filter that is not half-band.
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity decim2_poly is
    generic (
        W : integer := 16
    );
    port (
        clk     : in  std_logic;
        reset   : in  std_logic;
        x_in    : in  std_logic_vector(W-1 downto 0);
        y_out   : out std_logic_vector(W-1 downto 0);
        y_valid : out std_logic
    );
end entity decim2_poly;

architecture rtl of decim2_poly is
    type e_t is array (0 to 4) of integer;
    type o_t is array (0 to 3) of integer;
    constant E : e_t := (0, 0, 16298, 0, 0);
    constant O : o_t := (-743, 8978, 8978, -743);

    type de_t is array (0 to 4) of signed(W-1 downto 0);
    type do_t is array (0 to 3) of signed(W-1 downto 0);
    signal de : de_t := (others => (others => '0'));
    signal do : do_t := (others => (others => '0'));

    signal phase : std_logic := '0';
begin

    process (clk)
        variable acc : signed(W+17 downto 0);
        variable dev : de_t;
        variable dov : do_t;
    begin
        if rising_edge(clk) then
            if reset = '1' then
                de      <= (others => (others => '0'));
                do      <= (others => (others => '0'));
                phase   <= '0';
                y_out   <= (others => '0');
                y_valid <= '0';
            else
                phase <= not phase;

                -- Variables, not the signals: the result for this output
                -- must include the sample arriving on THIS edge, and a
                -- signal would still be holding the previous one. Same
                -- lesson as M07's FIFO count and M31's comma detector.
                dev := de;
                dov := do;

                if phase = '0' then
                    -- An even-numbered sample. Shift it in, and this is
                    -- also when a result is due.
                    dev := signed(x_in) & dev(0 to 3);

                    -- WHY HERE and not on the odd phase. The output
                    -- y[2m] pairs h[2j] with x[2m-2j] and h[2j+1] with
                    -- x[2m-2j-1] -- so the odd samples it needs are the
                    -- ones that arrived BEFORE this even one, which is
                    -- exactly what `do` holds right now. Computing on the
                    -- odd phase instead pairs each even coefficient with
                    -- an odd sample from the future, and produces a
                    -- perfectly smooth output that is a different filter.
                    --
                    -- I got this wrong first time round. It only showed up
                    -- against a full-rate reference; every property you
                    -- would think to check by eye still held.
                    acc := (others => '0');
                    for j in 0 to 4 loop
                        acc := acc + resize(dev(j) * to_signed(E(j), 17), W+18);
                    end loop;
                    for j in 0 to 3 loop
                        acc := acc + resize(dov(j) * to_signed(O(j), 17), W+18);
                    end loop;
                    y_out <= std_logic_vector(
                                 resize(shift_right(acc + to_signed(2**14, W+18), 15), W));
                    y_valid <= '1';
                else
                    dov := signed(x_in) & dov(0 to 2);
                    y_valid <= '0';
                end if;

                de <= dev;
                do <= dov;
            end if;
        end if;
    end process;

end architecture rtl;
