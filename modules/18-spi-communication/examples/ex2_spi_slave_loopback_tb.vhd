library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- Hand-drives sclk/mosi directly (this entity has no clock of its own —
-- it's clocked entirely by whatever a master supplies), preloads 0x7E, and
-- shifts in 0x3D one bit at a time. Verified by hand: after 8 clocks the
-- shift register has been entirely displaced by the incoming byte
-- (received_data=0x3D), having shifted preload_data's bits out via miso in
-- MSB-first order along the way (0,1,1,1,1,1,1,0).

entity spi_slave_loopback_tb is
end entity spi_slave_loopback_tb;

architecture sim of spi_slave_loopback_tb is
    signal cs_n          : std_logic := '1';
    signal sclk          : std_logic := '0';
    signal mosi          : std_logic := '0';
    signal miso          : std_logic;
    signal preload_data  : std_logic_vector(7 downto 0) := x"7E";
    signal received_data : std_logic_vector(7 downto 0);
    signal pass_count, fail_count : integer := 0;

    type bit_array is array (natural range <>) of std_logic;
    constant mosi_bits     : bit_array(0 to 7) := ('0','0','1','1','1','1','0','1'); -- 0x3D, MSB first
    constant miso_expected : bit_array(0 to 7) := ('0','1','1','1','1','1','1','0'); -- preload 0x7E, MSB first
begin
    dut: entity work.spi_slave_loopback
        port map (cs_n => cs_n, sclk => sclk, mosi => mosi, miso => miso,
                   preload_data => preload_data, received_data => received_data);

    stim: process
    begin
        wait for 10 ns;
        cs_n <= '0';               -- select the slave; preload_data becomes visible on miso
        wait for 5 ns;

        for i in 0 to 7 loop
            if miso = miso_expected(i) then
                report "PASS: miso bit " & integer'image(i) & " = " & std_logic'image(miso_expected(i));
                pass_count <= pass_count + 1;
            else
                report "FAIL: miso bit " & integer'image(i) & " expected=" & std_logic'image(miso_expected(i)) &
                       " got=" & std_logic'image(miso)
                    severity error;
                fail_count <= fail_count + 1;
            end if;

            mosi <= mosi_bits(i);
            wait for 5 ns;
            sclk <= '1';                -- rising edge: slave samples mosi, shifts, miso updates
            wait for 5 ns;
            sclk <= '0';
            wait for 5 ns;
        end loop;

        if to_integer(unsigned(received_data)) = 16#3D# then
            report "PASS: received_data=0x3D after 8 clocks — the mosi byte fully shifted in";
            pass_count <= pass_count + 1;
        else
            report "FAIL: expected received_data=0x3D, got " & integer'image(to_integer(unsigned(received_data)))
                severity error;
            fail_count <= fail_count + 1;
        end if;

        wait for 10 ns;
        if fail_count = 0 then
            report "ALL TESTS PASSED (" & integer'image(pass_count) & "/" & integer'image(pass_count) & ")" severity note;
        else
            report "TESTS FAILED: " & integer'image(fail_count) & " failing, " & integer'image(pass_count) & " passing"
                severity error;
        end if;
        wait;
    end process;
end architecture sim;
