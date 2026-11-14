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
  /**
   * Module id where it first appears in code the reader is shown.
   *
   * COMPUTED, not typed: tools/sync_syntax_seen.ts scans the course's own
   * VHDL with `detect` and writes this field, and test_syntax fails if the
   * two disagree. The hand-typed values this replaced said `report` was
   * first seen in module 6 and `wait for` likewise; both are in module
   * 1's first testbench. They had been right once, before two modules
   * were added in front of everything else.
   */
  seenIn?: string;
  /** How to recognise this construct in VHDL source (comments stripped). */
  detect?: RegExp;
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
        detect: /<=/,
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
        seenIn: "m01",
      },
      {
        token: ":=",
        detect: /:=/,
        meaning:
          "Assigns to a VARIABLE, or gives an initial value at declaration. Takes " +
          "effect immediately, like assignment in software.",
        example: `variable count : integer := 0;   -- initial value
count := count + 1;              -- immediate; the next line sees it`,
        gotcha:
          "Choosing := over <= is not a style preference. A variable updates instantly " +
          "and a signal does not, so swapping one for the other changes what hardware " +
          "you get — often turning a register into a wire.",
        seenIn: "m01",
      },
      {
        token: "=  /=",
        detect: /\/=|[^<>:\/=]=[^>=]/,
        meaning: "Equal, and not-equal. There is no != in VHDL.",
        example: `if state = IDLE then ...
if data /= x"FF" then ...`,
        seenIn: "m01",
      },
      {
        token: "=>",
        detect: /=>/,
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
        seenIn: "m01",
      },
      {
        token: "and  or  not  xor",
        meaning:
          "Logic operators, applied bit by bit across vectors of equal length. `not` binds " +
          "tightest; the others have NO precedence between them.",
        example: `y      <= (a and b) or c;            -- the brackets are required
parity <= d(0) xor d(1) xor d(2);    -- one operator repeated is fine
low    <= data and x"0F";            -- element by element on vectors`,
        gotcha:
          "`a and b or c` does not compile. C quietly decides that && binds tighter " +
          "than ||; VHDL refuses to guess, so mixed operators always need brackets. " +
          "nand and nor need them even when repeated.",
        detect: /\b(and|or|not|xor|nand|nor|xnor)\b/i,
        seenIn: "m01",
      },
      {
        token: "+  -  *",
        meaning:
          "Arithmetic, on signed, unsigned and integer only. std_logic_vector has none, " +
          "because a bag of bits does not say whether it is signed.",
        example: `sum  <= a + b;                          -- as wide as the WIDER operand
full <= resize(a, 9) + resize(b, 9);    -- widen first to keep the carry
prod <= a * b;                          -- width is the SUM of both widths`,
        gotcha:
          "Addition does not grow: two 8-bit values give 8 bits and the carry falls off " +
          "silently, so you widen the operands first. Multiplication does grow, to the " +
          "sum of the widths. Most fixed-point bugs are one of those two facts forgotten.",
        detect: /[\w)]\s*[+*]\s*[\w(]/,
        seenIn: "m01",
      },
      {
        token: "mod  rem  **  abs",
        meaning:
          "Remainder, power and absolute value. Mostly used on constants while the design " +
          "is being built — `2**N` for a depth, `mod` for a wrap.",
        example: `constant DEPTH : integer := 2**ADDR_BITS;
idx := (idx + 1) mod DEPTH;`,
        gotcha:
          "mod and rem differ only for negative operands: mod takes the sign of the " +
          "divisor, rem of the dividend. And dividing by anything that is not a power " +
          "of two at run time is not free hardware — Module 15 is about exactly why.",
        detect: /\b(mod|rem|abs)\b|\*\*/i,
        seenIn: "m01",
      },
      {
        token: "shift_left / shift_right",
        meaning:
          "Shift a signed or unsigned value by a number of places — the cheap way to " +
          "multiply or divide by a power of two.",
        example: `half   <= shift_right(x, 1);    -- x / 2
times8 <= shift_left(x, 3);     -- x * 8; the top bits fall off`,
        gotcha:
          "On a SIGNED value shift_right copies the sign bit in; on an UNSIGNED one it " +
          "shifts in zeros. That is why the type matters. It also rounds toward minus " +
          "infinity rather than toward zero: -1 shifted right is still -1.",
        detect: /\bshift_(left|right)\s*\(/i,
        seenIn: "m12",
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
        detect: /'[01]'/,
        meaning:
          "SINGLE quotes: one bit, of type std_logic. Also 'U', 'X', 'Z' and a few more.",
        example: `reset <= '1';
if enable = '0' then ...`,
        gotcha:
          "'U' means uninitialised — a signal nobody has driven yet. Seeing U in a " +
          "waveform almost always means a missing assignment or a missing reset, not a " +
          "broken simulator.",
        seenIn: "m01",
      },
      {
        token: '"1010"',
        detect: /"[01]{2,}"/,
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
        detect: /\b[xo]"[0-9a-f_]+"/i,
        meaning: "Hexadecimal and octal vector literals. x\"3F\" is 8 bits, not 2.",
        example: `byte_out <= x"3F";           -- "00111111"`,
        seenIn: "m26",
      },
      {
        token: "1_000_000",
        detect: /\b\d+_\d+\b/,
        meaning:
          "Underscores in numbers are ignored — purely to make long constants readable.",
        example: `constant CLK_HZ : integer := 100_000_000;`,
      },
      {
        token: "10 ns",
        meaning:
          "A time: a number, a space and a unit — fs, ps, ns, us, ms, sec. Meaningful " +
          "in simulation only.",
        example: `wait for 10 ns;
constant CLK_PERIOD : time := 10 ns;
clk <= not clk after CLK_PERIOD / 2;`,
        gotcha:
          "`time` is a real type, not decoration: you can keep one in a constant, divide " +
          "it by two and compare two of them. Strictly the space is required, though " +
          "some tools let `10ns` through.",
        detect: /\b\d+\s+(fs|ps|ns|us|ms|sec)\b/i,
        seenIn: "m01",
      },
    ],
  },

  {
    title: "Structure",
    blurb: "The skeleton every file is built from.",
    entries: [
      {
        token: "entity … end entity",
        detect: /^\s*entity\s+\w+\s+is\b/im,
        meaning:
          "The outside of a block: its name and its ports. What other code can connect to.",
        example: `entity half_adder is
    port (
        a, b       : in  std_logic;
        sum, carry : out std_logic
    );
end entity half_adder;`,
        seenIn: "m01",
      },
      {
        token: "architecture … end architecture",
        detect: /^\s*architecture\b/im,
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
        seenIn: "m01",
      },
      {
        token: "in  out  inout",
        detect: /:\s*(in|out|inout)\s/i,
        meaning:
          "Port direction. `in` can be read, `out` can be driven. `inout` is both and is " +
          "rare — it is for real bidirectional pins.",
        gotcha:
          "In VHDL-93 you cannot read your own `out` port. VHDL-2008 allows it, and this " +
          "course targets 2008, but older code works around it with an internal signal.",
        seenIn: "m01",
      },
      {
        token: "signal",
        detect: /^\s*signal\b/im,
        meaning:
          "A wire inside an architecture, connecting things that are not ports. Declared " +
          "before `begin`.",
        example: `architecture structural of full_adder is
    signal sum1, carry1 : std_logic;
begin`,
        seenIn: "m01",
      },
      {
        token: "component / port map",
        detect: /\bport\s+map\b/i,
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
        seenIn: "m01",
      },
      {
        token: "generic",
        detect: /\bgeneric\b/i,
        meaning:
          "A compile-time parameter — a width, a depth, a divisor. Set per instance, " +
          "fixed once built.",
        example: `entity tick_gen is
    generic (DIV : integer := 4);
    port (...);

-- and at the instantiation:
t0: tick_gen generic map (DIV => 8) port map (...);`,
        seenIn: "m01",
      },
      {
        token: "library / use",
        detect: /^\s*library\b/im,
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
        seenIn: "m01",
      },
      {
        token: "label :",
        meaning:
          "Names a statement. Required on every instantiation and every generate; " +
          "optional, and worth using, on a process.",
        example: `dut  : entity work.adder port map (...);

stim : process
begin
    ...
end process stim;`,
        gotcha:
          "The label is what appears in the waveform hierarchy and in error messages. " +
          "An unlabelled process shows up under a generated name built from its line " +
          "number, which tells you nothing.",
        detect: /^\s*\w+\s*:\s*(process|entity|for|if|block|component)\b/im,
        seenIn: "m01",
      },
      {
        token: "entity work.name",
        meaning:
          "Instantiates a block directly, with no component declaration. `work` is the " +
          "library your own files are compiled into.",
        example: `dut: entity work.full_adder
    port map (a => a, b => b, cin => cin, sum => sum, cout => cout);`,
        gotcha:
          "The entity must already be compiled, so file ORDER matters: the block before " +
          "the thing that uses it. A component declaration defers that check, which is " +
          "the only real reason left to write one.",
        detect: /\bentity\s+work\.\w+/i,
        seenIn: "m01",
      },
      {
        token: "constant",
        meaning:
          "A named value that never changes. It costs no hardware: it is folded in when " +
          "the design is built.",
        example: `constant WIDTH  : integer := 8;
constant COEFFS : coeff_array_t := (1, 2, 1);`,
        gotcha:
          "VHDL names are not case-sensitive. `constant COUNT` and `signal count` in the " +
          "same architecture are one name declared twice, and the second is an error.",
        detect: /^\s*constant\b/im,
        seenIn: "m01",
      },
      {
        token: "type … is array",
        meaning:
          "Defines a new type that is a row of another type — a memory, a delay line, " +
          "a table of coefficients.",
        example: `type ram_t is array (0 to 15) of std_logic_vector(7 downto 0);
signal ram : ram_t;
...
ram(to_integer(addr)) <= din;`,
        gotcha:
          "The type has to be declared before a signal can have it; there is no " +
          "anonymous array. And an array of vectors cannot be written to a waveform " +
          "file, which is why a RAM's contents are missing from the viewer.",
        detect: /\btype\s+\w+\s+is\s+array\b/i,
        seenIn: "m01",
      },
      {
        token: "type … is (A, B, C)",
        meaning:
          "An enumeration: a type whose only possible values are the names you list. " +
          "How the states of a state machine are written.",
        example: `type state_t is (IDLE, RUN, DONE);
signal state : state_t := IDLE;
...
case state is
    when IDLE => ...`,
        gotcha:
          "The synthesiser picks the bit pattern — binary, one-hot, whatever it likes — " +
          "so never assume IDLE is \"00\". Under GHDL an enumerated signal is also " +
          "absent from the waveform; the run panel says where to find it.",
        detect: /\btype\s+\w+\s+is\s*\(/i,
        seenIn: "m05",
      },
      {
        token: "subtype",
        meaning:
          "A type with a narrower range that stays compatible with its parent. Usually " +
          "just a width given a name.",
        example: `subtype byte_t  is std_logic_vector(7 downto 0);
subtype index_t is integer range 0 to 15;`,
        detect: /^\s*subtype\b/im,
        seenIn: "m06",
      },
      {
        token: "function",
        meaning:
          "Computes a value from its arguments and does nothing else. Usable anywhere an " +
          "expression is, and it synthesises to plain logic.",
        example: `function parity(v : std_logic_vector) return std_logic is
    variable p : std_logic := '0';
begin
    for i in v'range loop
        p := p xor v(i);
    end loop;
    return p;
end function;`,
        gotcha:
          "A function cannot wait, cannot assign a signal and takes no time. If it needs " +
          "any of those, it is a procedure.",
        detect: /^\s*(impure\s+|pure\s+)?function\b/im,
        seenIn: "m06",
      },
      {
        token: "procedure",
        meaning:
          "A reusable block of statements. Unlike a function it returns nothing, may " +
          "wait, and may drive signals — the workhorse of a testbench.",
        example: `procedure check(expected : std_logic; msg : string) is
begin
    assert y = expected report "FAIL: " & msg severity error;
end procedure;
...
check('1', "sel=00 selects d0");`,
        gotcha:
          "Declared between `process` and `begin`, it can see that process's signals " +
          "directly. Declared in a package it sees only what is passed in, and a signal " +
          "it drives has to be passed as `signal`.",
        detect: /^\s*procedure\b/im,
        seenIn: "m03",
      },
      {
        token: "package",
        meaning:
          "A file of shared declarations — types, constants, functions — that several " +
          "design files can `use`.",
        example: `package filter_pkg is
    constant TAPS : integer := 9;
    type coeff_t is array (0 to TAPS-1) of integer;
end package;

-- in another file:
use work.filter_pkg.all;`,
        gotcha: "It has to be compiled before anything that uses it.",
        detect: /^\s*package\b/im,
      },
    ],
  },

  {
    title: "Behaviour",
    blurb: "Everything below describes hardware. None of it executes in order.",
    entries: [
      {
        token: "process ( ) … end process",
        detect: /\bprocess\b/i,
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
        seenIn: "m01",
      },
      {
        token: "rising_edge(clk)",
        detect: /\brising_edge\s*\(/i,
        meaning:
          "True on the instant clk goes 0 to 1. The standard way to say 'this is a " +
          "register'.",
        example: `if rising_edge(clk) then
    q <= d;        -- a flip-flop, in one line
end if;`,
        seenIn: "m02",
      },
      {
        token: "if / elsif / else / end if",
        detect: /\bif\b[^;]*\bthen\b/i,
        meaning:
          "Conditional. Note the spelling: `elsif`, no second e, and `end if` is two words.",
        example: `if reset = '1' then
    q <= '0';
elsif rising_edge(clk) then
    q <= d;
end if;`,
        seenIn: "m01",
      },
      {
        token: "case … when … end case",
        detect: /\bcase\b[^;]*\bis\b/i,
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
        detect: /<=[^;]*\bwhen\b[^;]*\belse\b/i,
        meaning:
          "The concurrent form of a conditional — a multiplexer written as one assignment, " +
          "outside any process.",
        example: `y <= a when sel = '0' else b;`,
        seenIn: "m03",
      },
      {
        token: "for … generate",
        detect: /\bfor\s+\w+\s+in\b[^;]*\bgenerate\b/i,
        meaning:
          "Builds repeated hardware at compile time. A loop that produces copies, not a " +
          "loop that runs.",
        example: `gen_bits: for i in 0 to 3 generate
    fa: full_adder port map (a => a(i), b => b(i), ...);
end generate;`,
        seenIn: "m11",
      },
      {
        token: "others",
        detect: /\bothers\b/i,
        meaning: "'Everything not named above.' Used in aggregates and in case statements.",
        example: `cnt  <= (others => '0');    -- all bits zero, whatever the width
when others => ...          -- the catch-all branch`,
        gotcha:
          "(others => '0') is width-independent, which is why it is preferred over " +
          "\"0000\" — change the width and it still compiles and still means zero.",
        seenIn: "m01",
      },
      {
        token: "variable",
        meaning:
          "A value local to one process that updates IMMEDIATELY, on the line that " +
          "assigns it. Declared between `process` and `begin`.",
        example: `process(clk)
    variable total : unsigned(7 downto 0);
begin
    if rising_edge(clk) then
        total := a + b;      -- updated now
        y <= total + c;      -- sees the new total
    end if;
end process;`,
        gotcha:
          "A variable READ before it is assigned, in a clocked process, remembers its " +
          "value from the previous clock — so it becomes a register whether you meant " +
          "one or not. Assign first, then read.",
        detect: /^\s*variable\b/im,
        seenIn: "m01",
      },
      {
        token: "for … loop",
        meaning:
          "Repeats statements for each value of an index. The loop declares its own " +
          "index, and you cannot assign to it.",
        example: `for i in 0 to 7 loop
    sum := sum + taps(i);
end loop;`,
        gotcha:
          "In a design this is NOT iteration over time. The loop is unrolled when the " +
          "design is built: eight iterations are eight adders, all at once. Only in a " +
          "testbench, with a `wait` inside, does a loop take time.",
        detect: /\bfor\s+\w+\s+in\b[^;]*\bloop\b/i,
        seenIn: "m01",
      },
      {
        token: "while … loop   exit   next",
        meaning:
          "`while` loops on a condition, `exit` leaves a loop early, `next` skips to the " +
          "following iteration. Testbench tools.",
        example: `while not done loop
    wait until rising_edge(clk);
    exit when timeout = 0;
    timeout := timeout - 1;
end loop;`,
        gotcha:
          "A loop whose number of trips is not known when the design is built cannot " +
          "become hardware. Keep `while` for testbenches.",
        detect: /\bwhile\b[^;]*\bloop\b|^\s*(exit|next)\b/im,
        seenIn: "m08",
      },
      {
        token: "'range  'length  'high  'low",
        meaning:
          "Attributes: facts about a signal or a type, read with a tick. They let code " +
          "follow a width instead of hard-coding it.",
        example: `for i in data'range loop ...      -- every index of data
if n = data'length - 1 then ...
msb <= data(data'high);`,
        gotcha:
          "`'range` keeps the direction it was declared with: for a `7 downto 0` vector " +
          "it counts from 7 down to 0, not up.",
        detect: /'(range|length|high|low|left|right)\b/i,
        seenIn: "m15",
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
        detect: /\bstd_logic(_vector)?\b/i,
        meaning:
          "One bit, and an array of bits. The wire types. They carry no notion of number.",
        gotcha:
          "std_logic_vector has no arithmetic. You cannot add two of them without " +
          "converting first — that is what numeric_std is for.",
        seenIn: "m01",
      },
      {
        token: "signed / unsigned",
        detect: /\b(un)?signed\b/i,
        meaning:
          "Same bits, plus a meaning: these ARE numbers, and + - * work on them.",
        example: `signal count : unsigned(7 downto 0);
count <= count + 1;`,
        seenIn: "m01",
      },
      {
        token: "to_integer / to_unsigned / to_signed",
        detect: /\bto_(integer|unsigned|signed)\s*\(/i,
        meaning:
          "Convert between the numeric types and plain integers. to_unsigned and " +
          "to_signed need a width, because the result has to be some number of bits.",
        example: `n    <= to_integer(unsigned(data));
data <= std_logic_vector(to_unsigned(n, 8));`,
        gotcha:
          "to_signed(-200, 8) does not fit in 8 bits and VHDL wraps it SILENTLY to +56. " +
          "A literal out of range for its width is not an error — it is a wrong number.",
        seenIn: "m01",
      },
      {
        token: "downto / to",
        detect: /\bdownto\b/i,
        meaning:
          "Which way an index runs. `(7 downto 0)` puts the most significant bit on the " +
          "left, which is the convention for numbers.",
        example: `signal byte : std_logic_vector(7 downto 0);   -- bit 7 is the MSB`,
        gotcha:
          "`(0 to 7)` is legal and reverses everything. Mixing the two in one design is " +
          "a reliable source of bugs that look like wiring errors.",
        seenIn: "m01",
      },
      {
        token: "&",
        detect: /[\w)"\x27]\s*&\s*[\w("\x27]/,
        meaning: "Concatenation — glues bits or vectors into a longer vector.",
        example: `word <= high_byte & low_byte;        -- 8 + 8 = 16 bits
shifted <= data(6 downto 0) & '0';   -- shift left by one`,
        seenIn: "m01",
      },
      {
        token: "resize",
        detect: /\bresize\s*\(/i,
        meaning:
          "Change the width of a signed or unsigned, sign-extending or zero-extending " +
          "as appropriate.",
        example: `wide <= resize(narrow, 16);`,
        seenIn: "m09",
      },
      {
        token: "integer  natural  positive",
        meaning:
          "Whole numbers. natural is zero or more and positive is one or more — the same " +
          "type with a floor, so a bad value is caught the moment it appears.",
        example: `generic (WIDTH : positive := 8);
signal   count : integer range 0 to 15;    -- built as 4 bits
variable i     : natural;`,
        gotcha:
          "An integer signal with no range is built 32 bits wide. `integer range 0 to 15` " +
          "tells the synthesiser to build 4, and makes the simulator stop if the value " +
          "ever reaches 16.",
        detect: /:\s*(integer|natural|positive)\b/i,
        seenIn: "m01",
      },
      {
        token: "boolean",
        meaning:
          "true or false. The type of every condition — and NOT the same thing as the " +
          "std_logic values '1' and '0'.",
        example: `variable ok : boolean := true;
...
ok := ok and (y = expected);
if ok then ...`,
        gotcha:
          "`if enable then` is rejected when enable is a std_logic, because a wire is " +
          "not a truth value. Write `if enable = '1' then`. VHDL-2008 relaxes this; " +
          "spelling out the comparison is clearer anyway.",
        detect: /:\s*boolean\b/i,
        seenIn: "m01",
      },
      {
        token: "real   math_real",
        meaning:
          "Floating point, and the library of sin, cos, log2 and the rest. For working " +
          "out constants while the design is built — never for running hardware.",
        example: `use ieee.math_real.all;
...
constant K : integer := integer(round(sin(MATH_PI / 4.0) * 127.0));`,
        gotcha:
          "No FPGA has a `sin` gate. This is legal in a design only where the answer is " +
          "fixed before any hardware exists — filling a ROM, sizing a counter. Module " +
          "7's sine table is the pattern.",
        detect: /\bmath_real\b|:\s*real\b|\breal\s*\(/i,
        seenIn: "m07",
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
        detect: /\bwait\s+(for|until)\b/i,
        meaning:
          "Pause a process. `wait for 10 ns` waits a fixed time; `wait until <cond>` " +
          "waits for something to happen.",
        example: `wait for 10 ns;
wait until rising_edge(clk);
wait until done = '1' for 1 us;   -- with a timeout`,
        gotcha:
          "`wait until` with no timeout waits forever if the condition never comes. In a " +
          "testbench that is a hang, not a failure — the run never finishes.",
        seenIn: "m01",
      },
      {
        token: "after",
        detect: /\bafter\b/i,
        meaning: "Schedules an assignment to happen later. How a clock is generated.",
        example: `clk <= not clk after 5 ns;   -- a 100 MHz clock, forever`,
        seenIn: "m02",
      },
      {
        token: "report … severity",
        detect: /\breport\b/i,
        meaning:
          "Prints a message. Severity note, warning, error or failure — failure stops " +
          "the simulation.",
        example: `report "PASS: counter reached 10";
report "FAIL: expected 10" severity error;`,
        seenIn: "m01",
      },
      {
        token: "assert",
        detect: /\bassert\b/i,
        meaning:
          "Check a condition and report if it is false. `assert X report Y severity Z`.",
        example: `assert count = 10
    report "count was " & integer'image(count)
    severity error;`,
        seenIn: "m03",
      },
      {
        token: "std.env.stop",
        detect: /\b(std\.env\.)?(stop|finish)\s*[(;]/i,
        meaning: "Ends the simulation deliberately.",
        example: `std.env.stop;`,
        gotcha:
          "A testbench with a free-running clock needs this. Without it every process can " +
          "finish and the simulator still has clock events queued, so `run all` never " +
          "returns — the test passes and then hangs.",
        seenIn: "m01",
      },
      {
        token: "integer'image(n)",
        detect: /'image\b/i,
        meaning:
          "Converts a value to text so it can go in a report. The tick is an attribute.",
        example: `report "got " & integer'image(count);`,
        seenIn: "m01",
      },
      {
        token: "wait;",
        meaning:
          "Stop this process for ever. The last line of a stimulus process, so that it " +
          "does not start again from the top.",
        example: `stim: process
begin
    ...
    report "ALL TESTS PASSED";
    wait;
end process;`,
        gotcha:
          "Without it, a process with no sensitivity list loops back to `begin` and runs " +
          "the whole test again. And where the testbench also has a free-running clock, " +
          "`wait;` alone never ends the run — that is what std.env.stop is for.",
        detect: /\bwait\s*;/i,
        seenIn: "m01",
      },
      {
        token: "to_string(x)",
        meaning:
          "VHDL-2008: text for almost any value, vectors included. The modern " +
          "replacement for 'image, which only handles single values.",
        example: `report "got " & to_string(data) & " expected " & to_string(expected);`,
        gotcha:
          "The file has to be compiled as VHDL-2008. `integer'image(n)` works under " +
          "every standard but cannot print a vector.",
        detect: /\bto_string\s*\(/i,
        seenIn: "m04",
      },
    ],
  },
];

/** Every entry, flattened — for searching. */
export function allSyntax(): SyntaxEntry[] {
  return SYNTAX.flatMap((g) => g.entries);
}
