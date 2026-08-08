-- ============================================================
-- REFERENCE SOLUTION - 3-Stage CORDIC Cascade
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cordic_3stage is
    port (
        clk   : in  std_logic;
        d     : in  std_logic;
        x_in  : in  std_logic_vector(7 downto 0);
        y_in  : in  std_logic_vector(7 downto 0);
        x_out : out std_logic_vector(10 downto 0);
        y_out : out std_logic_vector(10 downto 0)
    );
end entity cordic_3stage;

architecture rtl of cordic_3stage is
    component cordic_stage is
        generic (
            WIDTH : integer := 8;
            SHIFT : integer := 0
        );
        port (
            clk   : in  std_logic;
            d     : in  std_logic;
            x_in  : in  std_logic_vector(WIDTH-1 downto 0);
            y_in  : in  std_logic_vector(WIDTH-1 downto 0);
            x_out : out std_logic_vector(WIDTH downto 0);
            y_out : out std_logic_vector(WIDTH downto 0)
        );
    end component;

    signal x1, y1 : std_logic_vector(8 downto 0);
    signal x2, y2 : std_logic_vector(9 downto 0);
begin

    stage0: cordic_stage
        generic map (WIDTH => 8, SHIFT => 0)
        port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x1, y_out => y1);

    stage1: cordic_stage
        generic map (WIDTH => 9, SHIFT => 1)
        port map (clk => clk, d => d, x_in => x1, y_in => y1, x_out => x2, y_out => y2);

    stage2: cordic_stage
        generic map (WIDTH => 10, SHIFT => 2)
        port map (clk => clk, d => d, x_in => x2, y_in => y2, x_out => x_out, y_out => y_out);

end architecture rtl;
