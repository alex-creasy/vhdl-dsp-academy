library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- COURSEWORK - integer square root, two bits at a time.
--
-- Division brings down one bit per step because each digit of the answer
-- has two possible values. Square root brings down TWO bits per step,
-- for a reason worth pausing on: squaring doubles the number of bits, so
-- a 16-bit input has an 8-bit root, and each step of the root consumes
-- two steps' worth of input.
--
-- The algorithm is long division's cousin. At each step you have a
-- partial root, and you ask whether the next bit of the root can be a 1.
-- The test is whether the remainder can absorb
--
--     (2 * root + 1) * 1   ==   (root << 2) | 1     in the shifted domain
--
-- which is just the algebra of (r+1)^2 = r^2 + 2r + 1, rearranged so
-- that no multiplier is needed anywhere. That is the whole trick: a
-- square root computed with nothing but shifts, a compare and a
-- subtract.

entity isqrt is
    generic (
        WIDTH : integer := 16                   -- must be even
    );
    port (
        clk   : in  std_logic;
        reset : in  std_logic;
        start : in  std_logic;
        x     : in  std_logic_vector(WIDTH-1 downto 0);
        root  : out std_logic_vector(WIDTH/2-1 downto 0);
        busy  : out std_logic;
        done  : out std_logic                   -- one-cycle strobe
    );
end entity isqrt;

architecture rtl of isqrt is
    type state_t is (IDLE, RUN, FINISH);
    signal state : state_t := IDLE;

    -- The remainder can reach 2*root+1, so it needs two bits more than
    -- the root itself.
    signal rem_r  : unsigned(WIDTH/2+1 downto 0)   := (others => '0');
    signal root_r : unsigned(WIDTH/2-1 downto 0)   := (others => '0');
    signal x_r    : unsigned(WIDTH-1 downto 0)     := (others => '0');
    signal step   : integer range 0 to WIDTH/2-1   := 0;
begin
    root <= std_logic_vector(root_r);
    busy <= '1' when state /= IDLE else '0';

    process (clk)
        -- Variables: the shifted remainder and the trial value are both
        -- computed and used within one clock edge.
        variable shifted : unsigned(WIDTH/2+1 downto 0);
        variable trial   : unsigned(WIDTH/2+1 downto 0);
    begin
        if rising_edge(clk) then
            if reset = '1' then
                state  <= IDLE;
                rem_r  <= (others => '0');
                root_r <= (others => '0');
                done   <= '0';
                step   <= 0;
            else
                done <= '0';

                case state is
                    when IDLE =>
                        if start = '1' then
                            x_r    <= unsigned(x);
                            rem_r  <= (others => '0');
                            root_r <= (others => '0');
                            step   <= WIDTH/2 - 1;
                            state  <= RUN;
                        end if;

                    when RUN =>
                        -- TODO:
                        -- 1) shifted := rem_r shifted left by 2, with the
                        --    next PAIR of bits of x_r brought down. The
                        --    pair is x_r(2*step+1 downto 2*step).
                        --
                        -- 2) trial := (root_r shifted left by 2) or 1
                        --    -- resize root_r to the remainder's width
                        --    first, or the concatenation will not fit.
                        --
                        -- 3) if shifted >= trial:
                        --        rem_r  <= shifted - trial
                        --        root_r <= (root_r shifted left by 1) or 1
                        --    else:
                        --        rem_r  <= shifted
                        --        root_r <= root_r shifted left by 1
                        --
                        -- 4) when step = 0, go to FINISH; otherwise
                        --    decrement step.

                    when FINISH =>
                        done  <= '1';
                        state <= IDLE;
                end case;
            end if;
        end if;
    end process;
end architecture rtl;
