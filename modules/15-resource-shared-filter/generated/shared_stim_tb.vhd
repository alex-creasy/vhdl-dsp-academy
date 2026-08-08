library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- ============================================================
-- GENERATED FILE — do not edit by hand.
--
-- 512-sample chirp at 90% of full scale, driving shared_fir_stream.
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

entity shared_stim_tb is
end entity shared_stim_tb;

architecture sim of shared_stim_tb is
    signal clk : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(15 downto 0);
    signal y_valid : std_logic;

    type stim_array_t is array (natural range <>) of integer;
    constant STIM : stim_array_t(0 to 511) := (
        0, 11, 23, 36, 48, 60, 71, 82, 92, 100, 107, 112,
        114, 114, 110, 104, 95, 82, 67, 49, 28, 7, -16, -38,
        -60, -79, -95, -106, -113, -114, -109, -97, -80, -57, -30, -1,
        28, 57, 81, 100, 111, 114, 107, 91, 67, 36, 1, -34,
        -66, -92, -109, -114, -107, -87, -57, -19, 21, 59, 90, 109,
        114, 102, 76, 38, -6, -49, -86, -109, -114, -100, -69, -25,
        24, 68, 101, 114, 105, 75, 30, -22, -70, -103, -114, -99,
        -62, -9, 46, 90, 113, 107, 75, 22, -37, -86, -112, -107,
        -72, -16, 45, 94, 114, 100, 54, -9, -70, -108, -111, -76,
        -15, 52, 100, 114, 86, 26, -44, -97, -114, -86, -24, 48,
        101, 113, 77, 9, -64, -109, -106, -56, 20, 87, 114, 88,
        20, -58, -109, -105, -49, 32, 97, 112, 69, -12, -86, -114,
        -79, 0, 80, 114, 83, 4, -78, -114, -81, 1, 83, 114,
        73, -14, -93, -112, -57, 36, 105, 103, 31, -63, -113, -84,
        5, 91, 111, 50, -48, -111, -90, -1, 90, 111, 45, -56,
        -113, -79, 19, 103, 101, 15, -84, -112, -44, 62, 114, 66,
        -41, -112, -81, 23, 107, 92, -9, -102, -98, 0, 98, 101,
        5, -96, -101, -4, 97, 100, -1, -101, -96, 10, 105, 88,
        -25, -111, -76, 43, 114, 58, -64, -113, -33, 86, 105, 1,
        -104, -86, 35, 114, 55, -71, -110, -13, 101, 88, -36, -114,
        -46, 81, 104, -10, -110, -65, 67, 109, 4, -107, -72, 62,
        110, 5, -108, -68, 68, 107, -8, -112, -53, 84, 97, -33,
        -114, -24, 103, 73, -68, -105, 20, 114, 30, -102, -72, 72,
        101, -32, -114, -10, 110, 49, -93, -81, 67, 102, -35, -113,
        2, 113, 29, -106, -56, 92, 78, -74, -94, 55, 105, -35,
        -112, 15, 114, 2, -114, -18, 112, 31, -108, -42, 105, 50,
        -101, -56, 98, 61, -96, -63, 95, 64, -95, -62, 97, 60,
        -99, -55, 102, 48, -106, -39, 109, 27, -112, -13, 114, -3,
        -114, 21, 110, -40, -103, 60, 90, -80, -72, 97, 49, -109,
        -20, 114, -12, -111, 44, 97, -75, -73, 99, 39, -113, 2,
        112, -44, -95, 82, 61, -107, -16, 114, -35, -98, 80, 60,
        -109, -7, 112, -49, -87, 95, 36, -114, 26, 99, -83, -51,
        113, -16, -103, 79, 54, -113, 18, 101, -84, -45, 114, -32,
        -91, 96, 23, -113, 59, 70, -110, 13, 100, -90, -30, 113,
        -60, -65, 112, -27, -90, 102, 4, -105, 86, 30, -112, 69,
        50, -114, 54, 64, -114, 42, 74, -112, 34, 79, -111, 30,
        81, -110, 30, 79, -111, 36, 74, -113, 45, 65, -114, 58,
        50, -113, 74, 31, -108, 91, 5, -96, 106, -26, -75, 114,
        -59, -44, 111, -89, -3, 93, -110, 42, 57, -113, 84, 7,
        -92, 111, -49, -47, 110, -96, 16, 75, -114, 77, 11, -92,
        112, -61, -29, 100, -109, 50, 39, -104, 107, -47, -40, 104,
        -108, 51, 34, -100, 111, -63, -19, 90, -114, 80, -5, -72,
        112, -98, 37, 42, -100, 112, -72, 0
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.shared_fir_stream
        generic map (
            DATA_WIDTH => 8,
            ACC_WIDTH => 16
        )
        port map (
            clk => clk,
            reset => reset,
            x_in => x_in,
            y_out => y_out,
            y_valid => y_valid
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
