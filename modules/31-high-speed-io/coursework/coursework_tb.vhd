library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Self-checking testbench for word_aligner. Don't edit.
--
-- Feeds a raw serial stream, one bit per clock, LSB first:
--
--   5 bits of garbage  (the receiver has joined mid-transmission)
--   the comma, 0xBC    (the boundary marker)
--   0x53               (data)
--   0xC1               (data)
--
-- The garbage is chosen so that no eight-bit window before the real
-- comma matches it -- a false lock would be a much more confusing
-- failure than no lock at all, and the stream would have to be
-- redesigned rather than the DUT fixed.

entity word_aligner_tb is
end entity word_aligner_tb;

architecture sim of word_aligner_tb is
    constant W : integer := 8;

    signal clk     : std_logic := '0';
    signal reset   : std_logic := '1';
    signal s_in    : std_logic := '0';
    signal aligned : std_logic;
    signal d_out   : std_logic_vector(W-1 downto 0);
    signal valid   : std_logic;


    type bit_array is array (natural range <>) of integer;
    constant STREAM : bit_array(0 to 28) := (
        1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0,
        0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 1
    );
    constant EXPECT : bit_array(0 to 1) := (16#53#, 16#C1#);

    signal words_seen : integer := 0;
    signal values_ok  : std_logic := '1';
    signal locked_early : std_logic := '0';
begin
    clk <= not clk after 5 ns;

    dut: entity work.word_aligner
        generic map (WORD_WIDTH => W, COMMA => 188)
        port map (clk => clk, reset => reset, s_in => s_in,
                  aligned => aligned, d_out => d_out, valid => valid);

    -- Watches every word the DUT emits, in order.
    monitor: process
    begin
        wait until rising_edge(clk);
        wait for 1 ns;
        if valid = '1' then
            if words_seen <= 1 then
                if to_integer(unsigned(d_out)) /= EXPECT(words_seen) then
                    report "FAIL: word " & integer'image(words_seen) & " expected " &
                           integer'image(EXPECT(words_seen)) & " got " &
                           integer'image(to_integer(unsigned(d_out))) severity error;
                    values_ok <= '0';
                end if;
            end if;
            words_seen <= words_seen + 1;
        end if;
    end process;

    stim: process
        -- Variables, not signals: three consecutive signal assignments in one
        -- process execution collapse to the last one, so the tallies would
        -- read 1/1 however many checks ran.
        variable pass_count, fail_count : integer := 0;
    begin
        wait until rising_edge(clk); wait for 1 ns;
        reset <= '0';

        for i in STREAM'range loop
            if STREAM(i) = 1 then s_in <= '1'; else s_in <= '0'; end if;
            wait until rising_edge(clk); wait for 1 ns;

            -- Alignment must not be claimed before the comma has fully
            -- arrived, which is bit 12 of this stream.
            if i < 12 and aligned = '1' then
                locked_early <= '1';
            end if;
        end loop;
        s_in <= '0';

        for i in 1 to 4 loop
            wait until rising_edge(clk); wait for 1 ns;
        end loop;

        if aligned = '1' then
            report "PASS: aligned to the comma";
            pass_count := pass_count + 1;
        else
            report "FAIL: never aligned" severity error;
            fail_count := fail_count + 1;
        end if;

        if locked_early = '0' then
            report "PASS: did not lock before the comma arrived";
            pass_count := pass_count + 1;
        else
            report "FAIL: claimed alignment early" severity error;
            fail_count := fail_count + 1;
        end if;

        if words_seen = 2 then
            report "PASS: two words emitted (the comma is not data)";
            pass_count := pass_count + 1;
        else
            report "FAIL: expected 2 words, got " & integer'image(words_seen) severity error;
            fail_count := fail_count + 1;
        end if;

        if values_ok = '1' then
            report "PASS: words are 0x53 then 0xC1";
            pass_count := pass_count + 1;
        else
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
