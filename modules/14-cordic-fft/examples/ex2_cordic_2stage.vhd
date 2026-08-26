library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Two cordic_stage instances chained: SHIFT=0 (45 deg) then SHIFT=1
-- (~26.57 deg), rotating by a combined ~71.57 degrees. Notice the WIDTH
-- generic grows between stages (8 -> 9) to match the previous stage's
-- widened output - the same "keep the extra headroom, don't narrow
-- early" principle from Modules 9-13, now chained across stages built
-- from the SAME reusable generic entity, structurally instantiated
-- exactly like Module 3's half_adder/full_adder composition.

entity cordic_2stage is
    port (
        clk   : in  std_logic;
        d     : in  std_logic;
        x_in  : in  std_logic_vector(7 downto 0);
        y_in  : in  std_logic_vector(7 downto 0);
        x_out : out std_logic_vector(9 downto 0);
        y_out : out std_logic_vector(9 downto 0)
    );
end entity cordic_2stage;

architecture rtl of cordic_2stage is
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

    signal x1, y1 : std_logic_vector(8 downto 0);  -- stage 0's output (9 bits)
begin

    stage0: cordic_stage
        generic map (WIDTH => 8, SHIFT => 0)
        port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x1, y_out => y1);

    stage1: cordic_stage
        generic map (WIDTH => 9, SHIFT => 1)
        port map (clk => clk, d => d, x_in => x1, y_in => y1, x_out => x_out, y_out => y_out);

end architecture rtl;
