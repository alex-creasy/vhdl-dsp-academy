library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- ============================================================
-- GENERATED FILE — do not edit by hand.
--
-- 512 samples of full-scale pseudo-random noise, seeded so the run reproduces exactly. A truncating IIR feeds its rounding error back into itself, so the bias here should be clearly non-zero.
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

entity iir_stim_tb is
end entity iir_stim_tb;

architecture sim of iir_stim_tb is
    signal clk : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(8 downto 0);

    type stim_array_t is array (natural range <>) of integer;
    constant STIM : stim_array_t(0 to 511) := (
        -32, 80, 37, -80, -52, 100, 90, 91, -79, -5, -105, 29,
        22, 112, -110, -31, 68, 93, 67, 48, -62, 11, -48, 109,
        46, 84, -76, 1, -61, -99, -27, -31, -31, -15, 89, 89,
        63, 99, 98, 54, -20, -17, 55, -8, -15, 14, 30, 58,
        45, 40, 56, 74, 22, -47, 112, 39, -9, -101, 95, -87,
        84, -86, 13, 80, 6, -24, 6, 101, 23, -70, 64, 3,
        29, -91, 114, 7, -13, -77, -28, 87, 48, 47, -42, -53,
        108, -34, -43, 12, -30, -83, -113, 3, -26, 42, -49, -53,
        -43, 83, 46, 54, -57, -4, 78, 99, 87, 70, -60, 105,
        -43, -102, -114, 107, 39, -92, -39, 3, -29, -95, -9, 111,
        -79, 30, 72, -86, -57, 81, -32, 59, -14, -18, -12, -49,
        58, -53, 30, 6, -107, 70, -53, 106, 58, 41, 84, 16,
        42, -18, 1, 23, -39, 14, 64, -76, -47, -108, -94, -13,
        97, 102, -60, 66, 92, -90, 41, -76, 32, 51, 74, 34,
        44, -44, -48, 78, 0, 47, 113, 15, -87, 42, -10, -77,
        87, 13, 60, -86, -105, 61, 108, -101, 92, -7, 114, -81,
        102, -21, -69, 11, 106, 51, -63, -2, -57, -5, 90, 103,
        -46, 114, -106, -77, 28, -33, 42, -25, 21, 11, -106, 47,
        -20, -59, -112, 29, 41, -83, -30, 104, -92, -53, 45, -76,
        -46, 78, 64, -97, 79, -15, -100, 57, 92, 27, -48, 90,
        -94, -34, 18, -97, 8, 48, -30, 21, -72, 68, -86, 87,
        62, 85, 48, 39, -82, -95, 62, -36, 51, -31, 19, -60,
        -22, -56, -76, 60, -94, 77, 44, 29, 43, -104, -18, 15,
        -44, 99, 38, -47, 93, 53, 29, 32, 50, 65, -106, -100,
        -86, 48, 91, 109, 77, -51, 82, 35, 21, 105, 107, 20,
        35, -86, 74, 11, 81, -53, -26, 68, -111, 68, 110, -81,
        90, -47, -61, 68, -98, -66, 113, -59, -31, -14, -14, 8,
        60, -55, 109, 74, 84, 6, 28, 94, -23, -78, 91, -72,
        -49, -48, 9, -47, -50, 21, 1, -43, -63, 44, -105, -40,
        -26, 39, 84, 32, -12, -107, 36, -96, -86, 48, -10, -96,
        -16, 89, 40, -1, -81, 73, 62, -27, 103, 80, 75, -83,
        -59, -43, 15, 66, 55, -95, 9, -53, -58, 90, 20, -109,
        -64, 45, 46, -60, -99, 49, 100, 17, -53, 98, -101, -74,
        55, -72, 103, -42, -97, -85, -90, -113, 12, 33, 31, -25,
        -103, 18, 24, 60, -57, 72, 51, -6, 67, -92, 26, -63,
        -55, -98, -64, -47, -88, -3, -93, 85, -108, 10, 15, -2,
        -78, 62, -91, -81, -26, 114, -38, 63, 7, -59, 3, -114,
        -113, 17, -3, -18, 10, -36, -41, 73, 85, -49, -60, -102,
        -4, -34, 1, 18, 86, -28, -21, 54, 105, 82, -12, -27,
        -17, -8, -22, -20, -40, -94, 97, -50, -82, 1, 52, 25,
        -87, -113, 34, -25, 24, 12, -101, -2, 33, -53, -24, -32,
        -73, -27, 89, -64, 2, 102, 35, -87, 86, 81, 56, 25,
        -38, -94, 88, 104, -45, -80, 100, -90
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.iir_leaky_integrator
        generic map (
            DATA_WIDTH => 8,
            SHIFT => 2
        )
        port map (
            clk => clk,
            reset => reset,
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
        wait until rising_edge(clk);
        wait for 1 ns;
        reset <= '0';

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
