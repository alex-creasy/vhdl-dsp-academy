library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Restoring division: long division, in hardware.
--
-- There is no divide operator you can synthesise. `a / b` in VHDL is
-- legal, simulates fine, and either fails to synthesise or produces an
-- enormous combinational block, depending on the tool's mood. Division
-- is not a single operation on an FPGA -- it is a sequence, and you
-- decide how long that sequence is.
--
-- The algorithm is exactly what you were taught on paper: bring down
-- the next digit, see if the divisor goes in, subtract if it does,
-- write the digit. In binary "does it go in" has only two answers, so
-- each step is one compare and one conditional subtract, and there are
-- as many steps as the dividend has bits.
--
-- This is the first design in the course that takes MANY cycles to
-- produce ONE answer, which is why it needs start/busy/done rather than
-- a value that is simply always there.

entity divider is
    generic (
        WIDTH : integer := 8
    );
    port (
        clk       : in  std_logic;
        reset     : in  std_logic;
        start     : in  std_logic;
        dividend  : in  std_logic_vector(WIDTH-1 downto 0);
        divisor   : in  std_logic_vector(WIDTH-1 downto 0);
        quotient  : out std_logic_vector(WIDTH-1 downto 0);
        remainder : out std_logic_vector(WIDTH-1 downto 0);
        busy      : out std_logic;
        done      : out std_logic       -- one-cycle strobe
    );
end entity divider;

architecture rtl of divider is
    type state_t is (IDLE, RUN, FINISH);
    signal state : state_t := IDLE;

    -- One bit wider than the operands: the shifted remainder can reach
    -- 2*(divisor-1)+1 before the subtract brings it back down.
    signal rem_r  : unsigned(WIDTH downto 0)     := (others => '0');
    signal quo_r  : unsigned(WIDTH-1 downto 0)   := (others => '0');
    signal div_r  : unsigned(WIDTH-1 downto 0)   := (others => '0');
    signal a_r    : unsigned(WIDTH-1 downto 0)   := (others => '0');
    signal bit_i  : integer range 0 to WIDTH-1   := 0;
begin
    quotient  <= std_logic_vector(quo_r);
    remainder <= std_logic_vector(rem_r(WIDTH-1 downto 0));
    busy      <= '1' when state /= IDLE else '0';

    process (clk)
        -- A variable again: the shifted remainder is computed and then
        -- immediately compared and possibly subtracted, all within one
        -- clock. A signal would compare the value from last cycle.
        variable shifted : unsigned(WIDTH downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state <= IDLE;
                rem_r <= (others => '0');
                quo_r <= (others => '0');
                done  <= '0';
                bit_i <= 0;
            else
                done <= '0';

                case state is
                    when IDLE =>
                        if start = '1' then
                            a_r   <= unsigned(dividend);
                            div_r <= unsigned(divisor);
                            rem_r <= (others => '0');
                            quo_r <= (others => '0');
                            bit_i <= WIDTH - 1;
                            state <= RUN;
                        end if;

                    when RUN =>
                        -- Bring down one bit of the dividend, MSB first.
                        shifted := rem_r(WIDTH-1 downto 0) & a_r(bit_i);

                        if shifted >= ('0' & div_r) then
                            rem_r        <= shifted - ('0' & div_r);
                            quo_r(bit_i) <= '1';
                        else
                            rem_r        <= shifted;
                            quo_r(bit_i) <= '0';
                        end if;

                        if bit_i = 0 then
                            state <= FINISH;
                        else
                            bit_i <= bit_i - 1;
                        end if;

                    when FINISH =>
                        -- One cycle for the last subtract to land in
                        -- rem_r before done is seen.
                        done  <= '1';
                        state <= IDLE;
                end case;
            end if;
        end if;
    end process;
end architecture rtl;
