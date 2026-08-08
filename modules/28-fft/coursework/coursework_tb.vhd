library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for fft4_stage2. Don't edit.
--
-- Purely combinational, so this is a table: seven input vectors, each
-- with the six numbers the DFT says must come out. Stage 1 is computed
-- here in the testbench, so a mistake in your stage 2 can't hide behind
-- one in stage 1.
--
-- The expected values were generated from Python's cmath against the
-- textbook definition X[k] = sum x[n]*exp(-2j*pi*k*n/4) -- not from the
-- same arithmetic these comments describe, which would only prove the
-- arithmetic agrees with itself.
--
-- The vectors are chosen, not random:
--   (1,2,3,4)         the standard worked example
--   (1,0,0,0)         an impulse -> a flat spectrum, every bin equal
--   (0,0,0,0)         zero in, zero out
--   (5,5,5,5)         DC only -> all the energy in bin 0
--   (10,-10,10,-10)   Nyquist only -> all the energy in bin 2
--   (3,1,4,1)         nothing special, to catch anything the rest miss
--   (-8,7,-6,5)       negatives everywhere, where a sign error shows

entity fft4_stage2_tb is
end entity fft4_stage2_tb;

architecture sim of fft4_stage2_tb is
    constant MW : integer := 9;
    constant OW : integer := 10;

    signal e0, e1, o0, o1 : std_logic_vector(MW-1 downto 0) := (others => '0');
    signal X0_re, X1_re, X1_im, X2_re, X3_re, X3_im
        : std_logic_vector(OW-1 downto 0);

    type vec_t is array (0 to 9) of integer;
    type vec_array_t is array (natural range <>) of vec_t;
    --        x0    x1    x2    x3  |  X0   X1re  X1im   X2   X3re  X3im
    constant V : vec_array_t(0 to 6) := (
        (   1,    2,    3,    4,    10,   -2,    2,   -2,   -2,   -2),
        (   1,    0,    0,    0,     1,    1,    0,    1,    1,    0),
        (   0,    0,    0,    0,     0,    0,    0,    0,    0,    0),
        (   5,    5,    5,    5,    20,    0,    0,    0,    0,    0),
        (  10,  -10,   10,  -10,     0,    0,    0,   40,    0,    0),
        (   3,    1,    4,    1,     9,   -1,    0,    5,   -1,    0),
        (  -8,    7,   -6,    5,    -2,   -2,   -2,  -26,   -2,    2)
    );
begin

    dut: entity work.fft4_stage2
        generic map (MID_WIDTH => MW, OUT_WIDTH => OW)
        port map (e0 => e0, e1 => e1, o0 => o0, o1 => o1,
                  X0_re => X0_re, X1_re => X1_re, X1_im => X1_im,
                  X2_re => X2_re, X3_re => X3_re, X3_im => X3_im);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable conj_ok : boolean := true;

        procedure expect(name : string; got : std_logic_vector; want : integer) is
            variable g : integer;
        begin
            g := to_integer(signed(got));
            if g = want then
                pass_count := pass_count + 1;
            else
                report "FAIL: " & name & " = " & integer'image(g) &
                       ", expected " & integer'image(want) severity error;
                fail_count := fail_count + 1;
            end if;
        end procedure;
    begin
        for i in V'range loop
            -- Stage 1, done here so your stage 2 is what's under test.
            e0 <= std_logic_vector(to_signed(V(i)(0) + V(i)(2), MW));
            e1 <= std_logic_vector(to_signed(V(i)(0) - V(i)(2), MW));
            o0 <= std_logic_vector(to_signed(V(i)(1) + V(i)(3), MW));
            o1 <= std_logic_vector(to_signed(V(i)(1) - V(i)(3), MW));
            wait for 10 ns;

            expect("vec" & integer'image(i) & " X0_re", X0_re, V(i)(4));
            expect("vec" & integer'image(i) & " X1_re", X1_re, V(i)(5));
            expect("vec" & integer'image(i) & " X1_im", X1_im, V(i)(6));
            expect("vec" & integer'image(i) & " X2_re", X2_re, V(i)(7));
            expect("vec" & integer'image(i) & " X3_re", X3_re, V(i)(8));
            expect("vec" & integer'image(i) & " X3_im", X3_im, V(i)(9));

            -- For a REAL input, bin 3 must be the complex conjugate of
            -- bin 1. This catches the sign error the skeleton warns
            -- about, and it catches it without reference to the table --
            -- so it still fails even if you talked yourself into
            -- believing the expected values are wrong.
            if X3_re /= X1_re or
               to_integer(signed(X3_im)) /= -to_integer(signed(X1_im)) then
                conj_ok := false;
            end if;
        end loop;

        if conj_ok then
            report "PASS: X3 is the conjugate of X1 for every real input";
            pass_count := pass_count + 1;
        else
            report "FAIL: X3 is not the conjugate of X1 - a sign is backwards"
                severity error;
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
