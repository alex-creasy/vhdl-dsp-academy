library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- ============================================================
-- GENERATED FILE — do not edit by hand.
--
-- 512-sample chirp sweeping 1 to 200 cycles at 90% of full scale. h=[1,2,1] has a null at Nyquist, so the response should fade to nothing as the sweep approaches it.
--
-- Regenerate from the app rather than editing: this file is
-- overwritten every time the stimulus is changed, so edits made
-- here are lost without warning.
--
-- There are no assertions in this testbench, and that is
-- deliberate. The module's own testbench checks correctness
-- against values you can verify by hand. This one exists to
-- EXERCISE the design over a long, interesting input so the
-- analysis panel has something substantial to measure.
-- ============================================================

entity fir_stim_tb is
end entity fir_stim_tb;

architecture sim of fir_stim_tb is
    signal clk : std_logic := '0';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(13 downto 0);

    type stim_array_t is array (natural range <>) of integer;
    constant STIM : stim_array_t(0 to 511) := (
        0, 2, 4, 7, 10, 14, 18, 23, 28, 34, 41, 47,
        54, 61, 68, 76, 83, 90, 96, 102, 107, 111, 113, 114,
        114, 111, 107, 100, 91, 80, 66, 51, 33, 15, -5, -25,
        -45, -64, -81, -95, -106, -112, -114, -111, -102, -88, -69, -46,
        -20, 8, 36, 62, 84, 102, 112, 114, 108, 93, 70, 41,
        8, -27, -59, -86, -105, -114, -111, -96, -70, -36, 3, 42,
        76, 101, 114, 111, 93, 61, 21, -23, -64, -96, -113, -111,
        -91, -55, -10, 38, 80, 107, 114, 99, 64, 16, -36, -81,
        -109, -113, -92, -50, 4, 58, 98, 114, 102, 63, 8, -50,
        -95, -114, -102, -60, -1, 59, 102, 114, 91, 39, -26, -83,
        -113, -105, -61, 4, 68, 108, 110, 70, 5, -63, -107, -110,
        -69, 0, 70, 110, 105, 55, -19, -85, -114, -92, -27, 50,
        104, 110, 62, -16, -86, -114, -85, -12, 68, 112, 97, 30,
        -54, -109, -103, -39, 47, 107, 104, 40, -48, -108, -102, -33,
        57, 111, 95, 17, -73, -114, -80, 9, 92, 112, 54, -42,
        -108, -97, -16, 78, 114, 65, -33, -107, -98, -13, 82, 113,
        53, -50, -112, -83, 16, 101, 101, 15, -85, -111, -40, 67,
        114, 58, -51, -114, -71, 38, 112, 79, -29, -110, -84, 25,
        109, 84, -25, -110, -82, 31, 111, 75, -41, -113, -64, 55,
        114, 48, -72, -112, -26, 89, 103, -2, -105, -85, 35, 114,
        56, -69, -111, -17, 98, 92, -29, -113, -54, 74, 108, 2,
        -107, -75, 56, 113, 19, -100, -84, 47, 114, 23, -100, -83,
        51, 113, 13, -105, -71, 67, 107, -11, -113, -46, 90, 90,
        -47, -112, -5, 110, 54, -87, -91, 50, 111, -6, -113, -36,
        100, 72, -75, -98, 43, 111, -8, -114, -25, 107, 54, -93,
        -77, 74, 95, -53, -106, 31, 112, -10, -114, -9, 113, 26,
        -109, -40, 105, 51, -100, -60, 95, 67, -91, -72, 88, 75,
        -86, -76, 85, 76, -87, -73, 89, 70, -93, -64, 97, 56,
        -102, -45, 107, 33, -111, -17, 114, -1, -114, 21, 110, -43,
        -101, 64, 86, -85, -66, 101, 39, -112, -8, 114, -27, -106,
        60, 86, -89, -55, 109, 15, -114, 29, 102, -71, -73, 102,
        29, -114, 23, 104, -71, -70, 105, 17, -114, 41, 92, -90,
        -42, 114, -22, -101, 80, 54, -112, 15, 103, -79, -53, 113,
        -21, -99, 87, 39, -114, 41, 85, -102, -11, 110, -70, -57,
        113, -30, -90, 101, 9, -108, 79, 43, -114, 53, 69, -112,
        28, 87, -105, 6, 99, -96, -11, 106, -88, -23, 109, -82,
        -30, 111, -79, -32, 111, -80, -29, 110, -84, -22, 107, -91,
        -9, 101, -100, 9, 90, -108, 31, 74, -114, 56, 49, -113,
        81, 17, -101, 103, -22, -77, 114, -62, -38, 108, -96, 12,
        81, -114, 63, 33, -105, 103, -29, -65, 114, -85, -1, 85,
        -114, 68, 21, -97, 111, -56, -33, 101, -109, 51, 36, -102,
        109, -54, -31, 98, -112, 64, 17, -89, 114, -80, 6, 71,
        -112, 99, -37, -42, 100, -112, 72, 0
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.fir_generic
        generic map (
            NUM_TAPS => 3,
            DATA_WIDTH => 8,
            COEFF_WIDTH => 3
        )
        port map (
            clk => clk,
            x_in => x_in,
            y_out => y_out
        );

    -- Label deliberately NOT "stim": VHDL identifiers are case-insensitive,
    -- so a process of that name collides with the STIM constant above and
    -- the architecture will not analyse. Nothing about the emitted text
    -- looks wrong; the two spellings differ on screen and not to the
    -- compiler.
    drive: process
    begin
        for i in STIM'range loop
            x_in <= std_logic_vector(to_signed(STIM(i), 8));
            wait until rising_edge(clk);
            wait for 1 ns;
        end loop;

        -- Let the last samples propagate through the pipeline before
        -- stopping, or the tail of the response never reaches the VCD.
        wait for 40 ns;

        report "GENERATED STIMULUS COMPLETE (512 samples)" severity note;
        std.env.stop;
        wait;
    end process;
end architecture sim;
