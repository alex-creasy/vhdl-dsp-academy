library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for bitrev_addr. Don't edit.
--
-- Four properties, and the last two are the ones that catch a reverser
-- that is subtly wrong rather than obviously wrong:
--
--   1. The combinational reverser produces the exact N=8 order.
--   2. The counter holds when en is low. (A design that ignores en
--      produces a perfect sequence at the wrong times, which reads as a
--      memory-addressing bug three modules later.)
--   3. Reversing twice returns the original -- checked across every
--      index, not asserted. This is what lets an in-place FFT permute
--      with pairwise swaps and no second buffer.
--   4. The addresses are a PERMUTATION: all 8 appear, exactly once. A
--      reverser that maps two indices to the same address would silently
--      drop a sample and duplicate another, and the output spectrum
--      would look entirely plausible.

entity bitrev_addr_tb is
end entity bitrev_addr_tb;

architecture sim of bitrev_addr_tb is
    constant B : integer := 3;
    constant N : integer := 2**B;

    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal en      : std_logic := '0';
    signal idx_in  : std_logic_vector(B-1 downto 0) := (others => '0');
    signal idx_rev : std_logic_vector(B-1 downto 0);
    signal count   : std_logic_vector(B-1 downto 0);
    signal addr    : std_logic_vector(B-1 downto 0);

    type int_array is array (natural range <>) of integer;
    -- 0, 4, 2, 6, 1, 5, 3, 7 — from the recursion, not from a table.
    constant ORDER : int_array(0 to 7) := (0, 4, 2, 6, 1, 5, 3, 7);
begin

    clk <= not clk after 5 ns;

    dut: entity work.bitrev_addr
        generic map (ADDR_BITS => B)
        port map (clk => clk, reset => reset, en => en,
                  idx_in => idx_in, idx_rev => idx_rev,
                  count => count, addr => addr);

    stim: process
        variable pass_count, fail_count : integer := 0;
        variable seen : int_array(0 to N-1) := (others => 0);
        variable comb_ok, invol_ok, hold_ok, perm_ok : boolean := true;
        variable r, rr, held : integer;
    begin
        -- ---- 1 & 3: the combinational reverser, exhaustively ----------
        for i in 0 to N-1 loop
            idx_in <= std_logic_vector(to_unsigned(i, B));
            wait for 5 ns;
            r := to_integer(unsigned(idx_rev));
            if r /= ORDER(i) then
                report "FAIL: reverse(" & integer'image(i) & ") = " &
                       integer'image(r) & ", expected " & integer'image(ORDER(i))
                    severity error;
                comb_ok := false;
            end if;

            -- Feed the result back in: reversing twice must be identity.
            idx_in <= std_logic_vector(to_unsigned(r, B));
            wait for 5 ns;
            rr := to_integer(unsigned(idx_rev));
            if rr /= i then
                report "FAIL: reversing " & integer'image(i) &
                       " twice gave " & integer'image(rr) severity error;
                invol_ok := false;
            end if;
        end loop;

        if comb_ok then
            report "PASS: the reverser produces 0 4 2 6 1 5 3 7";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        if invol_ok then
            report "PASS: reversing twice is the identity, for every index";
            pass_count := pass_count + 1;
        else
            fail_count := fail_count + 1;
        end if;

        -- ---- 2 & 4: the counter and its addresses --------------------
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';
        en    <= '1';

        for i in 0 to N-1 loop
            if to_integer(unsigned(addr)) /= ORDER(i) then
                report "FAIL: address " & integer'image(i) & " = " &
                       integer'image(to_integer(unsigned(addr))) &
                       ", expected " & integer'image(ORDER(i)) severity error;
                perm_ok := false;
            end if;
            seen(to_integer(unsigned(addr))) := seen(to_integer(unsigned(addr))) + 1;
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        for i in 0 to N-1 loop
            if seen(i) /= 1 then perm_ok := false; end if;
        end loop;

        if perm_ok then
            report "PASS: every address appears exactly once — it's a permutation";
            pass_count := pass_count + 1;
        else
            report "FAIL: the addresses are not a permutation — a sample is " &
                   "being dropped and another read twice" severity error;
            fail_count := fail_count + 1;
        end if;

        -- en low must FREEZE the address, not just slow it down.
        -- VHDL has no sequential `declare` block, so `held` is an ordinary
        -- process variable captured here rather than a local one.
        en   <= '0';
        held := to_integer(unsigned(addr));
        for i in 1 to 3 loop
            wait until rising_edge(clk); wait for 1 ns;
            if to_integer(unsigned(addr)) /= held then hold_ok := false; end if;
        end loop;

        if hold_ok then
            report "PASS: en low holds the address still";
            pass_count := pass_count + 1;
        else
            report "FAIL: the counter advanced while en was low" severity error;
            fail_count := fail_count + 1;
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
