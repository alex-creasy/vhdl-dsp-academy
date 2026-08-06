-- ============================================================
-- REFERENCE SOLUTION — Single-Stage CIC Decimator (R=4)
-- Try the exercise yourself first (coursework_skeleton.vhd).
-- ============================================================

library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

entity cic_decimator is
    generic (
        DATA_WIDTH : integer := 8;
        ACC_WIDTH  : integer := 16;
        R          : integer := 4
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        x_in      : in  std_logic_vector(DATA_WIDTH-1 downto 0);
        y_out     : out std_logic_vector(ACC_WIDTH-1 downto 0);
        valid_out : out std_logic
    );
end entity cic_decimator;

architecture rtl of cic_decimator is
    signal x_s         : signed(DATA_WIDTH-1 downto 0);
    signal integrator  : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal decim_count : integer range 0 to R-1 := 0;
    signal comb_prev   : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal y_reg        : signed(ACC_WIDTH-1 downto 0) := (others => '0');
    signal valid_reg    : std_logic := '0';
begin
    x_s <= signed(x_in);

    process (clk)
        variable new_integrator : signed(ACC_WIDTH-1 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                integrator  <= (others => '0');
                decim_count <= 0;
                comb_prev   <= (others => '0');
                y_reg       <= (others => '0');
                valid_reg   <= '0';
            else
                new_integrator := integrator + resize(x_s, ACC_WIDTH);
                integrator <= new_integrator;

                if decim_count = R-1 then
                    decim_count <= 0;
                    y_reg <= new_integrator - comb_prev;
                    comb_prev <= new_integrator;
                    valid_reg <= '1';
                else
                    decim_count <= decim_count + 1;
                    valid_reg <= '0';
                end if;
            end if;
        end if;
    end process;

    y_out <= std_logic_vector(y_reg);
    valid_out <= valid_reg;
end architecture rtl;
