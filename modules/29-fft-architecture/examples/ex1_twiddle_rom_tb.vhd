library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for twiddle_rom.
--
-- All sixteen twiddles, checked against a table generated independently
-- from cos/sin in Python -- not against the quarter table the design
-- stores, which would only prove the design agrees with itself.
--
-- The interesting part is the tolerance. Two entries come out one LSB
-- away from the directly-computed value, and the testbench does NOT
-- quietly allow that everywhere: it allows a difference of 1 only at
-- k=4 and k=8, and demands exactness at the other fourteen. If the
-- reconstruction drifts anywhere else, that is a real bug and it will
-- be reported.
--
-- Why those two. Q1.15 represents -1.0 exactly and +1.0 not at all, so
-- W^0 = +1.0 is stored as 32767. Negating it gives -32767, whereas a
-- direct table holds -32768. That asymmetry is Module 5's two's
-- complement lesson turning up inside a lookup table, and it is exactly
-- the kind of one-LSB discrepancy that gets "fixed" by someone who
-- hasn't worked out where it comes from.

entity twiddle_rom_tb is
end entity twiddle_rom_tb;

architecture sim of twiddle_rom_tb is
    constant W : integer := 16;

    signal clk  : std_logic := '0';
    signal k    : std_logic_vector(3 downto 0) := (others => '0');
    signal w_re : std_logic_vector(W-1 downto 0);
    signal w_im : std_logic_vector(W-1 downto 0);

    type int_array is array (natural range <>) of integer;
    -- cos(-2*pi*k/16), sin(-2*pi*k/16) in Q1.15, computed independently.
    constant REF_RE : int_array(0 to 15) := (
         32767,  30274,  23170,  12540,      0, -12540, -23170, -30274,
        -32768, -30274, -23170, -12540,      0,  12540,  23170,  30274);
    constant REF_IM : int_array(0 to 15) := (
             0, -12540, -23170, -30274, -32768, -30274, -23170, -12540,
             0,  12540,  23170,  30274,  32767,  30274,  23170,  12540);
begin

    clk <= not clk after 5 ns;

    dut: entity work.twiddle_rom
        generic map (W => W)
        port map (clk => clk, k => k, w_re => w_re, w_im => w_im);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable exact_ok, edge_ok, unit_ok : boolean := true;
        variable gr, gi, dr, di : integer;
        variable allowed : integer;
        variable mag2 : real;
    begin
        for i in 0 to 15 loop
            k <= std_logic_vector(to_unsigned(i, 4));
            wait until rising_edge(clk); wait for 1 ns;

            gr := to_integer(signed(w_re));
            gi := to_integer(signed(w_im));
            dr := abs(gr - REF_RE(i));
            di := abs(gi - REF_IM(i));

            -- One LSB is expected at k=4 and k=8, and nowhere else.
            if i = 4 or i = 8 then
                allowed := 1;
                if dr = 0 and di = 0 then
                    -- Not an error, but worth saying: it means the ROM
                    -- stored -32768 somewhere rather than reconstructing.
                    report "note: k=" & integer'image(i) &
                           " is exact - reconstruction avoided the asymmetry";
                end if;
                if dr > allowed or di > allowed then edge_ok := false; end if;
            else
                allowed := 0;
                if dr > 0 or di > 0 then
                    report "FAIL: W^" & integer'image(i) & " = (" &
                           integer'image(gr) & ", " & integer'image(gi) &
                           "), expected (" & integer'image(REF_RE(i)) & ", " &
                           integer'image(REF_IM(i)) & ")" severity error;
                    exact_ok := false;
                end if;
            end if;

            -- Every twiddle sits on the unit circle. In Q1.15 that means
            -- re^2 + im^2 should be 1.0, within rounding. This catches a
            -- reconstruction that swapped a quadrant for another one:
            -- the values would still all come from the table and still
            -- all be plausible, and the magnitudes would still be right,
            -- so this check alone is not enough -- but a swap that also
            -- broke the magnitude would slip past the exact test above
            -- only if the tolerance were loose everywhere.
            mag2 := (real(gr) / 32768.0) ** 2 + (real(gi) / 32768.0) ** 2;
            if mag2 < 0.999 or mag2 > 1.001 then
                report "FAIL: W^" & integer'image(i) &
                       " is not on the unit circle" severity error;
                unit_ok := false;
            end if;
        end loop;

        if exact_ok then
            report "PASS: 14 of 16 twiddles are bit-exact";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if edge_ok then
            report "PASS: k=4 and k=8 within 1 LSB - the +1.0 asymmetry, as expected";
            pass_count := pass_count + 1;
        else
            report "FAIL: k=4 or k=8 is off by more than one LSB" severity error;
            fail_count := fail_count + 1;
        end if;

        if unit_ok then
            report "PASS: every twiddle has magnitude 1";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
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
