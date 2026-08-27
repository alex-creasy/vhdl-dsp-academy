/* ============================================================
   syntax.ts — the VHDL notation, in one place.

   WHY THIS EXISTS
   ---------------
   Reported from module 4: "I'm guessing at what all the syntax means."
   Fair. The course teaches hardware and treats the language as the
   vehicle, so it explains what a process IS at length and never once
   says out loud what `<=` means. That works if you already read VHDL and
   is a wall if you don't.

   This is a reference, not a lesson: short entries, alphabetical within
   groups, each with the one sentence that actually removes the
   confusion. The `example` is shown on demand because a reference you
   have to scroll through is a reference you stop opening.

   The bar for an entry: could a competent engineer who has never
   written VHDL guess it wrong? `<=` yes (looks like less-or-equal).
   `entity` no. Being obscure is not the test; being MISLEADING is.
   ============================================================ */

export interface SyntaxEntry {
  /** The notation itself, as you would see it in code. */
  token: string;
  /** One line. What it does, not what it is called. */
  meaning: string;
  /** Shown when the entry is expanded. */
  example?: string;
  /** The trap, when there is one worth naming. */
  gotcha?: string;
  /** Module id where it is first used in anger, e.g. "m03". */
  seenIn?: string;
}

export interface SyntaxGroup {
  title: string;
  blurb: string;
  entries: SyntaxEntry[];
}

export const SYNTAX: SyntaxGroup[] = [
  {
    title: "Assignment and comparison",
    blurb:
      "The one that catches everybody: VHDL uses <= for both assignment and " +
      "less-than-or-equal, and which one it means depends entirely on where it sits.",
    entries: [
      {
        token: "<=",
        meaning:
          "Assigns to a SIGNAL. Read it as 'is driven by'. In a condition it means " +
          "less-than-or-equal instead — the compiler tells them apart by position.",
        example: `-- assignment: the wire 'sum' is driven by a xor b
sum <= a xor b;

-- comparison: same symbol, inside a condition
if count <= 7 then
    ...
end if;`,
        gotcha:
          "A signal assignment does NOT take effect immediately. Inside a process the " +
          "new value appears on the next delta cycle, so reading the signal on the very " +
          "next line still gives you the OLD value. This is the single most common " +
          "surprise in the language.",
        seenIn: "m03",
      },
      {
        token: ":=",
        meaning:
          "Assigns to a VARIABLE, or gives an initial value at declaration. Takes " +
          "effect immediately, like assignment in software.",
        example: `variable count : integer := 0;   -- initial value
count := count + 1;              -- immediate; the next line sees it`,
        gotcha:
          "Choosing := over <= is not a style preference. A variable updates instantly " +
          "and a signal does not, so swapping one for the other changes what hardware " +
          "you get — often turning a register into a wire.",
        seenIn: "m04",
      },
      {
        token: "=  /=",
        meaning: "Equal, and not-equal. There is no != in VHDL.",
        example: `if state = IDLE then ...
if data /= x"FF" then ...`,
      },
      {
        token: "=>",
        meaning:
          "'Goes to'. Used for named association in port maps, for choices in a case " +
          "or a when, and inside aggregates.",
        example: `-- named association: which signal lands on which pin
ha1: half_adder port map (a => x, b => y, sum => s, carry => c);

-- a choice in a case statement
case state is
    when IDLE => ...
end case;

-- an aggregate: every element gets '0'
cnt <= (others => '0');`,
        seenIn: "m03",
      },
    ],
  },

  {
    title: "Literals — quotes matter",
    blurb:
      "Single quotes and double quotes are different types, not a formatting choice.",
    entries: [
      {
        token: "'0'  '1'",
        meaning:
          "SINGLE quotes: one bit, of type std_logic. Also 'U', 'X', 'Z' and a few more.",
        example: `reset <= '1';
if enable = '0' then ...`,
        gotcha:
          "'U' means uninitialised — a signal nobody has driven yet. Seeing U in a " +
          "waveform almost always means a missing assignment or a missing reset, not a " +
          "broken simulator.",
        seenIn: "m03",
      },
      {
        token: '"1010"',
        meaning:
          "DOUBLE quotes: a vector of bits, of type std_logic_vector. Length is however " +
          "many characters you wrote.",
        example: `data <= "1010";              -- 4 bits
sel  <= "00";                -- 2 bits`,
        gotcha:
          "Width must match exactly. Assigning \"101\" to an 8-bit signal is an error, " +
          "not a zero-pad.",
        seenIn: "m03",
      },
      {
        token: 'x"3F"   o"77"',
        meaning: "Hexadecimal and octal vector literals. x\"3F\" is 8 bits, not 2.",
        example: `byte_out <= x"3F";           -- "00111111"`,
      },
      {
        token: "1_000_000",
        meaning:
          "Underscores in numbers are ignored — purely to make long constants readable.",
        example: `constant CLK_HZ : integer := 100_000_000;`,
      },
    ],
  },

  {
    title: "Structure",
    blurb: "The skeleton every file is built from.",
    entries: [
      {
        token: "entity … end entity",
        meaning:
          "The outside of a block: its name and its ports. What other code can connect to.",
        example: `entity half_adder is
    port (
        a, b       : in  std_logic;
        sum, carry : out std_logic
    );
end entity half_adder;`,
        seenIn: "m03",
      },
      {
        token: "architecture … end architecture",
        meaning:
          "The inside: how it actually works. One entity can have several, though this " +
          "course uses one each.",
        example: `architecture dataflow of half_adder is
    -- declarations go here: signals, components, constants
begin
    -- and the actual behaviour goes here
    sum <= a xor b;
end architecture dataflow;`,
        gotcha:
          "Everything between `is` and `begin` is DECLARATIONS. Everything after `begin` " +
          "is behaviour. Putting an assignment above `begin` is a syntax error, and it is " +
          "the commonest one when starting out.",
        seenIn: "m03",
      },
      {
        token: "in  out  inout",
        meaning:
          "Port direction. `in` can be read, `out` can be driven. `inout` is both and is " +
          "rare — it is for real bidirectional pins.",
        gotcha:
          "In VHDL-93 you cannot read your own `out` port. VHDL-2008 allows it, and this " +
          "course targets 2008, but older code works around it with an internal signal.",
        seenIn: "m03",
      },
      {
        token: "signal",
        meaning:
          "A wire inside an architecture, connecting things that are not ports. Declared " +
          "before `begin`.",
        example: `architecture structural of full_adder is
    signal sum1, carry1 : std_logic;
begin`,
        seenIn: "m03",
      },
      {
        token: "component / port map",
        meaning:
          "Declare the shape of a block you want to use, then instantiate it and say " +
          "which of your signals connect to its ports.",
        example: `component half_adder is
    port (a, b : in std_logic; sum, carry : out std_logic);
end component;
...
ha1: half_adder port map (a => x, b => y, sum => s, carry => c);`,
        gotcha:
          "Positional port maps — port map (x, y, s, c) — are legal and dangerous: " +
          "reorder the entity later and every instantiation silently miswires. Named " +
          "association costs more typing and cannot do that.",
        seenIn: "m03",
      },
      {
        token: "generic",
        meaning:
          "A compile-time parameter — a width, a depth, a divisor. Set per instance, " +
          "fixed once built.",
        example: `entity tick_gen is
    generic (DIV : integer := 4);
    port (...);

-- and at the instantiation:
t0: tick_gen generic map (DIV => 8) port map (...);`,
        seenIn: "m02",
      },
      {
        token: "library / use",
        meaning:
          "Brings in types and functions. `std_logic_1164` gives std_logic; " +
          "`numeric_std` gives signed/unsigned arithmetic.",
        example: `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;`,
        gotcha:
          "These apply to the NEXT design unit only. A file with three entities needs the " +
          "clause repeated before each one — which is why it appears three times in " +
          "module 3's coursework.",
        seenIn: "m03",
      },
    ],
  },

  {
    title: "Behaviour",
    blurb: "Everything below describes hardware. None of it executes in order.",
    entries: [
      {
        token: "process ( ) … end process",
        meaning:
          "A block whose statements run top-to-bottom, in sequence. The list in brackets " +
          "is the sensitivity list: the signals that wake it up.",
        example: `process (clk)
begin
    if rising_edge(clk) then
        count <= count + 1;
    end if;
end process;`,
        gotcha:
          "Processes run CONCURRENTLY with each other and with every concurrent " +
          "assignment. Sequential ordering exists only inside one process.",
        seenIn: "m04",
      },
      {
        token: "rising_edge(clk)",
        meaning:
          "True on the instant clk goes 0 to 1. The standard way to say 'this is a " +
          "register'.",
        example: `if rising_edge(clk) then
    q <= d;        -- a flip-flop, in one line
end if;`,
        seenIn: "m04",
      },
      {
        token: "if / elsif / else / end if",
        meaning:
          "Conditional. Note the spelling: `elsif`, no second e, and `end if` is two words.",
        example: `if reset = '1' then
    q <= '0';
elsif rising_edge(clk) then
    q <= d;
end if;`,
        seenIn: "m04",
      },
      {
        token: "case … when … end case",
        meaning: "Multi-way branch on one expression. Must cover every possible value.",
        example: `case sel is
    when "00"   => y <= a;
    when "01"   => y <= b;
    when others => y <= '0';   -- catches everything left
end case;`,
        gotcha:
          "`when others` is nearly always required, because std_logic has nine values and " +
          "you have to say what happens for the seven that are not 0 or 1.",
        seenIn: "m03",
      },
      {
        token: "when … else",
        meaning:
          "The concurrent form of a conditional — a multiplexer written as one assignment, " +
          "outside any process.",
        example: `y <= a when sel = '0' else b;`,
        seenIn: "m03",
      },
      {
        token: "for … generate",
        meaning:
          "Builds repeated hardware at compile time. A loop that produces copies, not a " +
          "loop that runs.",
        example: `gen_bits: for i in 0 to 3 generate
    fa: full_adder port map (a => a(i), b => b(i), ...);
end generate;`,
        seenIn: "m03",
      },
      {
        token: "others",
        meaning: "'Everything not named above.' Used in aggregates and in case statements.",
        example: `cnt  <= (others => '0');    -- all bits zero, whatever the width
when others => ...          -- the catch-all branch`,
        gotcha:
          "(others => '0') is width-independent, which is why it is preferred over " +
          "\"0000\" — change the width and it still compiles and still means zero.",
        seenIn: "m03",
      },
    ],
  },

  {
    title: "Types and conversion",
    blurb:
      "VHDL is strict about types. Most early errors are a conversion you did not write.",
    entries: [
      {
        token: "std_logic / std_logic_vector",
        meaning:
          "One bit, and an array of bits. The wire types. They carry no notion of number.",
        gotcha:
          "std_logic_vector has no arithmetic. You cannot add two of them without " +
          "converting first — that is what numeric_std is for.",
        seenIn: "m03",
      },
      {
        token: "signed / unsigned",
        meaning:
          "Same bits, plus a meaning: these ARE numbers, and + - * work on them.",
        example: `signal count : unsigned(7 downto 0);
count <= count + 1;`,
        seenIn: "m04",
      },
      {
        token: "to_integer / to_unsigned / to_signed",
        meaning:
          "Convert between the numeric types and plain integers. to_unsigned and " +
          "to_signed need a width, because the result has to be some number of bits.",
        example: `n    <= to_integer(unsigned(data));
data <= std_logic_vector(to_unsigned(n, 8));`,
        gotcha:
          "to_signed(-200, 8) does not fit in 8 bits and VHDL wraps it SILENTLY to +56. " +
          "A literal out of range for its width is not an error — it is a wrong number.",
        seenIn: "m09",
      },
      {
        token: "downto / to",
        meaning:
          "Which way an index runs. `(7 downto 0)` puts the most significant bit on the " +
          "left, which is the convention for numbers.",
        example: `signal byte : std_logic_vector(7 downto 0);   -- bit 7 is the MSB`,
        gotcha:
          "`(0 to 7)` is legal and reverses everything. Mixing the two in one design is " +
          "a reliable source of bugs that look like wiring errors.",
        seenIn: "m03",
      },
      {
        token: "&",
        meaning: "Concatenation — glues bits or vectors into a longer vector.",
        example: `word <= high_byte & low_byte;        -- 8 + 8 = 16 bits
shifted <= data(6 downto 0) & '0';   -- shift left by one`,
        seenIn: "m04",
      },
      {
        token: "resize",
        meaning:
          "Change the width of a signed or unsigned, sign-extending or zero-extending " +
          "as appropriate.",
        example: `wide <= resize(narrow, 16);`,
        seenIn: "m09",
      },
    ],
  },

  {
    title: "Simulation only",
    blurb:
      "These exist for testbenches. They describe time and reporting, which hardware " +
      "does not have — none of it is synthesisable.",
    entries: [
      {
        token: "wait for / wait until",
        meaning:
          "Pause a process. `wait for 10 ns` waits a fixed time; `wait until <cond>` " +
          "waits for something to happen.",
        example: `wait for 10 ns;
wait until rising_edge(clk);
wait until done = '1' for 1 us;   -- with a timeout`,
        gotcha:
          "`wait until` with no timeout waits forever if the condition never comes. In a " +
          "testbench that is a hang, not a failure — the run never finishes.",
        seenIn: "m06",
      },
      {
        token: "after",
        meaning: "Schedules an assignment to happen later. How a clock is generated.",
        example: `clk <= not clk after 5 ns;   -- a 100 MHz clock, forever`,
        seenIn: "m06",
      },
      {
        token: "report … severity",
        meaning:
          "Prints a message. Severity note, warning, error or failure — failure stops " +
          "the simulation.",
        example: `report "PASS: counter reached 10";
report "FAIL: expected 10" severity error;`,
        seenIn: "m06",
      },
      {
        token: "assert",
        meaning:
          "Check a condition and report if it is false. `assert X report Y severity Z`.",
        example: `assert count = 10
    report "count was " & integer'image(count)
    severity error;`,
        seenIn: "m06",
      },
      {
        token: "std.env.stop",
        meaning: "Ends the simulation deliberately.",
        example: `std.env.stop;`,
        gotcha:
          "A testbench with a free-running clock needs this. Without it every process can " +
          "finish and the simulator still has clock events queued, so `run all` never " +
          "returns — the test passes and then hangs.",
        seenIn: "m06",
      },
      {
        token: "integer'image(n)",
        meaning:
          "Converts a value to text so it can go in a report. The tick is an attribute.",
        example: `report "got " & integer'image(count);`,
        seenIn: "m06",
      },
    ],
  },
];

/** Every entry, flattened — for searching. */
export function allSyntax(): SyntaxEntry[] {
  return SYNTAX.flatMap((g) => g.entries);
}
