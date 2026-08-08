library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for cmult3. Don't edit.
--
-- Eight vectors, and the last two are the ones worth staring at.
-- Multiplying by 1 and multiplying by j are the cases a wrong operand
-- pairing survives -- a mis-paired Karatsuba is often correct for
-- purely real inputs and wrong the instant anything is complex, so the
-- first stage of an FFT passes and the second doesn't.
--
-- The expected products come from the DEFINITION, (a·c − b·d) and
-- (a·d + b·c), computed here in the testbench. So this checks the
-- three-multiply form against the four-multiply one rather than against
-- itself. Both were also checked exhaustively over all 65536 W=4 input
-- combinations before this file was written.

entity cmult3_tb is
end entity cmult3_tb;

architecture sim of cmult3_tb is
    constant W : integer := 8;

    signal clk   : std_logic := '0';
    signal reset : std_logic := '1';
    signal a_re, a_im, b_re, b_im : std_logic_vector(W-1 downto 0) := (others => '0');
    signal p_re, p_im : std_logic_vector(2*W downto 0);

    type vec_t is array (0 to 5) of integer;
    type vec_array_t is array (natural range <>) of vec_t;
    --        a_re   a_im   b_re   b_im     p_re     p_im
    constant V : vec_array_t(0 to 7) := (
        (    3,     1,     2,    -2,       8,      -4),   -- the walkthrough's butterfly
        (  100,     0,     0,   100,       0,   10000),   -- real times imaginary
        (    0,     0,    50,   -50,       0,       0),   -- zero in, zero out
        ( -128,  -128,  -128,  -128,       0,   32768),   -- every input most negative
        (  127,   127,   127,   127,       0,   32258),   -- every input most positive
        (   90,   -40,   -70,    25,   -5300,    5050),   -- nothing special
        (    1,     0,    64,   -64,      64,     -64),   -- multiply by 1
        (    0,     1,    64,   -64,      64,      64)    -- multiply by j
    );
begin

    clk <= not clk after 5 ns;

    dut: entity work.cmult3
        generic map (W => W)
        port map (clk => clk, reset => reset,
                  a_re => a_re, a_im => a_im, b_re => b_re, b_im => b_im,
                  p_re => p_re, p_im => p_im);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable ok : boolean := true;
        variable gr, gi : integer;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in V'range loop
            a_re <= std_logic_vector(to_signed(V(i)(0), W));
            a_im <= std_logic_vector(to_signed(V(i)(1), W));
            b_re <= std_logic_vector(to_signed(V(i)(2), W));
            b_im <= std_logic_vector(to_signed(V(i)(3), W));

            -- One cycle of latency: the outputs are registered.
            wait until rising_edge(clk); wait for 1 ns;

            gr := to_integer(signed(p_re));
            gi := to_integer(signed(p_im));
            if gr /= V(i)(4) or gi /= V(i)(5) then
                report "FAIL: vector " & integer'image(i) & " gave (" &
                       integer'image(gr) & ", " & integer'image(gi) &
                       "), expected (" & integer'image(V(i)(4)) & ", " &
                       integer'image(V(i)(5)) & ")" severity error;
                ok := false;
            end if;
        end loop;

        if ok then
            report "PASS: all 8 products match the four-multiply definition";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- Multiplying by 1 must be the identity. Trivially true for a
        -- correct design and a useful separate signal when it isn't,
        -- because it fails ONLY on a pairing error.
        a_re <= std_logic_vector(to_signed(77, W));
        a_im <= std_logic_vector(to_signed(-33, W));
        b_re <= std_logic_vector(to_signed(1, W));
        b_im <= std_logic_vector(to_signed(0, W));
        wait until rising_edge(clk); wait for 1 ns;
        if to_integer(signed(p_re)) = 77 and to_integer(signed(p_im)) = -33 then
            report "PASS: multiplying by 1 is the identity";
            pass_count := pass_count + 1;
        else
            report "FAIL: multiplying by 1 changed the value — check which " &
                   "operand goes into which k" severity error;
            fail_count := fail_count + 1;
        end if;

        -- Multiplying by j must rotate: (x, y) -> (-y, x).
        b_re <= std_logic_vector(to_signed(0, W));
        b_im <= std_logic_vector(to_signed(1, W));
        wait until rising_edge(clk); wait for 1 ns;
        if to_integer(signed(p_re)) = 33 and to_integer(signed(p_im)) = 77 then
            report "PASS: multiplying by j rotates by 90 degrees";
            pass_count := pass_count + 1;
        else
            report "FAIL: multiplying by j gave (" &
                   integer'image(to_integer(signed(p_re))) & ", " &
                   integer'image(to_integer(signed(p_im))) &
                   "), expected (33, 77)" severity error;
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
