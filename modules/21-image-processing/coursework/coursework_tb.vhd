library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for conv3x3. Don't edit.
--
-- Streams a 6x5 image in raster order where each pixel's value is its
-- own index (0..29), which makes every window sum something you can
-- check by hand: nine consecutive-ish integers whose total you can work
-- out on paper if you doubt the answer.
--
-- Only windows that sit fully inside the image are checked. The ones
-- overlapping the border involve pixels that never existed, and what a
-- filter should do at a border is a design decision, not a correctness
-- one -- see the stretch task.

entity conv3x3_tb is
end entity conv3x3_tb;

architecture sim of conv3x3_tb is
    constant DW : integer := 8;
    constant W  : integer := 6;
    constant H  : integer := 5;
    constant N  : integer := W * H;

    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal en      : std_logic := '0';
    signal pix_in  : std_logic_vector(DW-1 downto 0) := (others => '0');
    signal sum_out : std_logic_vector(DW+3 downto 0);

    signal pass_count, fail_count : integer := 0;

    type int_array is array (natural range <>) of integer;
    -- Edge number -> expected 3x3 sum, for the twelve fully-interior
    -- windows of a 6x5 image.
    constant chk_edge : int_array(0 to 11) :=
        (16, 17, 18, 19, 22, 23, 24, 25, 28, 29, 30, 31);
    constant chk_sum  : int_array(0 to 11) :=
        (63, 72, 81, 90, 117, 126, 135, 144, 171, 180, 189, 198);
begin
    clk <= not clk after 5 ns;

    dut: entity work.conv3x3
        generic map (DATA_WIDTH => DW, IMG_WIDTH => W)
        port map (clk => clk, reset => reset, en => en,
                  pix_in => pix_in, sum_out => sum_out);

    stim: process
        variable k  : integer := 0;
        variable ok : boolean := true;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        en    <= '1';

        -- A few edges past the last pixel, so the final windows finish
        -- travelling through the buffers.
        for t in 0 to 35 loop
            if t < N then
                pix_in <= std_logic_vector(to_unsigned(t, DW));
            else
                pix_in <= (others => '0');
            end if;

            wait until rising_edge(clk); wait for 1 ns;

            if k <= 11 and t = chk_edge(k) then
                if to_integer(unsigned(sum_out)) = chk_sum(k) then
                    report "PASS: window " & integer'image(k) & "  sum=" &
                           integer'image(to_integer(unsigned(sum_out)));
                else
                    report "FAIL: window " & integer'image(k) & "  expected=" &
                           integer'image(chk_sum(k)) & " got=" &
                           integer'image(to_integer(unsigned(sum_out)))
                        severity error;
                    ok := false;
                end if;
                k := k + 1;
            end if;
        end loop;
        en <= '0';

        if ok and k = 12 then
            report "PASS: all 12 interior windows correct";
            pass_count <= pass_count + 1;
        else
            report "FAIL: " & integer'image(k) & " of 12 windows checked" severity error;
            fail_count <= fail_count + 1;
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
