library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- ============================================================
-- GENERATED FILE — do not edit by hand.
--
-- 512-sample chirp at 90% of full scale, driving cic_decimator.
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

entity cic_stim_tb is
end entity cic_stim_tb;

architecture sim of cic_stim_tb is
    signal clk : std_logic := '0';
    signal reset : std_logic := '1';
    signal x_in  : std_logic_vector(7 downto 0) := (others => '0');
    signal y_out : std_logic_vector(15 downto 0);
    signal valid_out : std_logic;

    type stim_array_t is array (natural range <>) of integer;
    constant STIM : stim_array_t(0 to 511) := (
        0, 17, 34, 51, 67, 82, 94, 104, 111, 114, 113, 108,
        99, 85, 68, 47, 23, -2, -28, -53, -75, -93, -107, -113,
        -113, -106, -91, -69, -42, -12, 20, 51, 78, 99, 111, 114,
        106, 87, 60, 26, -11, -47, -79, -102, -113, -111, -96, -68,
        -31, 11, 51, 85, 107, 114, 104, 78, 39, -6, -51, -87,
        -110, -113, -97, -62, -16, 34, 77, 106, 114, 99, 63, 13,
        -40, -85, -111, -111, -86, -40, 16, 68, 104, 114, 94, 49,
        -9, -65, -104, -114, -91, -41, 21, 77, 110, 109, 74, 14,
        -50, -98, -114, -91, -37, 31, 88, 114, 98, 46, -24, -85,
        -114, -98, -43, 30, 91, 114, 90, 27, -47, -102, -112, -72,
        1, 74, 113, 98, 37, -42, -102, -111, -65, 14, 86, 114,
        82, 6, -73, -113, -92, -19, 65, 112, 95, 23, -63, -112,
        -94, -19, 68, 113, 88, 6, -79, -114, -75, 14, 94, 111,
        53, -42, -108, -99, -19, 74, 114, 72, -24, -102, -104, -27,
        70, 114, 70, -30, -106, -98, -11, 85, 112, 46, -59, -114,
        -73, 31, 108, 91, -6, -98, -103, -15, 87, 109, 30, -77,
        -112, -41, 70, 114, 47, -65, -114, -49, 65, 114, 47, -68,
        -113, -40, 75, 111, 29, -85, -107, -13, 96, 99, -8, -106,
        -84, 33, 113, 62, -61, -113, -32, 87, 103, -6, -107, -78,
        47, 114, 39, -85, -102, 11, 110, 68, -62, -111, -14, 102,
        83, -47, -114, -26, 97, 87, -43, -114, -25, 99, 83, -51,
        -112, -12, 106, 69, -69, -106, 15, 113, 42, -93, -86, 53,
        111, -2, -112, -47, 92, 85, -57, -108, 15, 114, 28, -104,
        -65, 81, 93, -51, -109, 17, 114, 17, -110, -47, 97, 72,
        -79, -91, 58, 104, -36, -112, 14, 114, 6, -113, -24, 110,
        40, -105, -52, 99, 63, -93, -71, 87, 77, -82, -81, 79,
        84, -77, -85, 77, 85, -78, -83, 80, 80, -84, -75, 89,
        68, -95, -59, 101, 48, -107, -34, 111, 17, -114, 1, 114,
        -22, -109, 45, 100, -66, -85, 87, 63, -103, -36, 112, 4,
        -114, 30, 104, -63, -83, 91, 52, -110, -12, 114, -31, -102,
        72, 72, -102, -29, 114, -22, -104, 70, 71, -104, -21, 114,
        -37, -95, 86, 49, -113, 13, 105, -72, -64, 109, -1, -109,
        67, 67, -109, 2, 107, -72, -60, 112, -16, -101, 86, 40,
        -114, 42, 83, -103, -6, 108, -76, -49, 114, -40, -82, 106,
        -4, -102, 89, 28, -112, 68, 54, -114, 47, 73, -111, 28,
        86, -106, 13, 94, -101, 2, 99, -98, -4, 101, -96, -5,
        101, -97, -2, 99, -100, 6, 94, -105, 19, 85, -110, 35,
        71, -114, 55, 52, -113, 77, 25, -106, 97, -7, -88, 111,
        -44, -58, 114, -79, -18, 100, -105, 30, 67, -114, 76, 17,
        -98, 108, -41, -55, 112, -91, 8, 80, -114, 72, 17, -95,
        111, -57, -34, 102, -108, 47, 42, -105, 106, -45, -42, 105,
        -107, 50, 35, -100, 111, -62, -19, 90, -114, 79, -5, -72,
        113, -98, 37, 42, -100, 112, -72, 0
    );
begin
    clk <= not clk after 5 ns;

    dut: entity work.cic_decimator
        generic map (
            DATA_WIDTH => 8,
            ACC_WIDTH => 16,
            R => 4
        )
        port map (
            clk => clk,
            reset => reset,
            x_in => x_in,
            y_out => y_out,
            valid_out => valid_out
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
