/* ============================================================
   Module 33 — 2D Convolution & Image Processing

   The module M07 (memory) and M08 (datapath control) were built as
   prerequisites for. Line buffers are FIFOs; the window is a pipeline
   that has to be balanced.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M33: ModuleInput = {
  id: "m33",
  index: 33,
  group: "CAPSTONE",
  title: "2D Convolution & Image Processing",
  tagline:
    "You never have the image. You have a 3x3 window sliding over a stream — and getting its three rows to line up is most of the work.",

  theory: [
    { kind: "heading", level: 2, text: "33.1 — The constraint that shapes everything" },
    {
      kind: "prose",
      html: `<p>On a CPU you load the image into memory and index it. A 1920x1080 frame is two megabytes; you address
      any pixel you like and the neighbours of pixel (r, c) are an obvious piece of arithmetic away.</p>
      <p>On an FPGA you get pixels one at a time, in raster order, at the rate the sensor or the link delivers them.
      There is no frame in memory unless you build one, and building one costs external DRAM plus a full frame of
      latency. So the question is not "how do I filter an image" but <strong>"what is the least I can store and
      still see a neighbourhood?"</strong></p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The answer is two rows",
      html: `<p>A 3x3 filter needs three vertically adjacent pixels. The pixel above the current one arrived
      <code>IMG_WIDTH</code> cycles ago; the one above that, <code>2*IMG_WIDTH</code> cycles ago. Two line buffers
      hold exactly that much history. For 1920-wide video that is under 4 kB — a couple of block RAMs — against 2 MB
      for the frame. The horizontal direction costs nine registers, and it costs nine registers whether the image is
      6 pixels wide or 4K.</p>`,
    },
    { kind: "heading", level: 2, text: "33.2 — A line buffer is a FIFO you already built" },
    {
      kind: "prose",
      html: `<p>Module 7's synchronous RAM, with an address counter that wraps at <code>IMG_WIDTH</code>, and the
      read placed before the write. That read-first ordering is what makes it a delay line rather than a
      pass-through: you take out what was written one full row ago, then write over it.</p>
      <p>Which means the collision behaviour that looked like a footnote in M07 is the entire mechanism here.</p>`,
    },
    { kind: "heading", level: 2, text: "33.3 — The bug that makes a window into a diagonal" },
    {
      kind: "prose",
      html: `<p>Here is the mistake worth meeting deliberately, because it produces numbers that look fine.</p>
      <p>Cascade two line buffers, tap the current pixel from the input, the middle row from the first buffer's
      output, and the top row from the second's. Then count registers on each path:</p>
      <ul>
        <li>current row: <strong>0</strong> registers</li>
        <li>one row up: <strong>W</strong>, the buffer's delay including its output register</li>
        <li>two rows up: <strong>2W + 1</strong> — because the second buffer is fed from an <em>already
        registered</em> signal, so it inherits an extra cycle</li>
      </ul>
      <p>The three rows are now offset by different amounts. What you have is not a 3x3 neighbourhood; it is a
      diagonal stripe through the image, one pixel further along on each row. It still produces a sum. The sum is
      still in the right ballpark. Nothing is obviously wrong, and every filter built on it is subtly incorrect.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Balance the taps",
      html: `<p>Add registers until every path from the input to the window has the same length: two on the current
      row, one on the middle row, none on the top. This is Module 10's pipeline balancing, in two dimensions — and
      the reason it is worth doing by hand once is that the failure has no symptom you would notice.</p>`,
    },
    { kind: "heading", level: 2, text: "33.4 — Widths grow, and borders are a decision" },
    {
      kind: "prose",
      html: `<p>Nine 8-bit pixels sum to at most 2295, which needs twelve bits. Resize each term <em>before</em>
      adding, not after: adding at 8 bits and widening the result gives a picture full of wrapped values that looks
      almost right, which is the worst kind of wrong.</p>
      <p>And what should the filter output at the edges of the frame, where part of the window falls outside the
      image? There is no correct answer — replicate the edge pixel, treat outside as zero, or simply mark those
      outputs invalid and let the next block ignore them. What matters is choosing deliberately. A design that
      silently produces sums involving pixels that never existed is not wrong so much as unspecified, and
      unspecified behaviour at frame edges is how a whole pipeline ends up with a dark border nobody can
      explain.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Add row and column counters to the coursework design and a <code>valid_out</code> that is high only
      when the whole window sits inside the image. That turns it from a block that produces some meaningless
      outputs into one that produces only meaningful ones — and it is exactly the controller work from Module
      23.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A line buffer" },
    {
      kind: "prose",
      html: `<p>One row of delay. The testbench streams 0, 1, 2, … and checks that what comes out is what went in
      exactly <code>IMG_WIDTH</code> cycles earlier — which is the only property a line buffer has.</p>`,
    },
    { kind: "code", file: "modules/33-image-processing/examples/ex1_line_buffer.vhd" },
    { kind: "code", file: "modules/33-image-processing/examples/ex1_line_buffer_tb.vhd" },
    { kind: "run", exercise: "ex1_line_buffer", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "Read the order of those two statements",
      html: `<p><code>d_out &lt;= row(addr)</code> comes before <code>row(addr) &lt;= d_in</code>. Swap them and it
      still compiles, still simulates, and still delays by a row — because signal assignment means both read the
      pre-edge value regardless of order. Write the same thing with variables and the order decides everything.
      That asymmetry is Module 4's lesson, and this is a good place to prove to yourself you believe it.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — a 3x3 window" },
    {
      kind: "prose",
      html: `<p>Two line buffers are instantiated for you, along with the balancing registers. What is missing is the
      horizontal half — three columns of history per row — and the sum.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>Shift each row's three registers along by one column every enabled cycle, newest first. The incoming
        value is <code>pix_d2</code> for the current row, <code>row1_d</code> for one row up, and
        <code>row2</code> for two rows up — the <strong>balanced</strong> taps, not <code>pix_in</code> and
        <code>row1</code>.</li>
        <li>Sum all nine registers into <code>sum_out</code>, resizing each term to the full output width before
        adding.</li>
      </ol>
      <p>The testbench streams a 6x5 image whose pixel values are their own raster indices, and checks the twelve
      windows that sit fully inside it. The first expected sum is <strong>63</strong>, which is
      1+2+3 + 7+8+9 + 13+14+15 — worth verifying on paper before you trust anything.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Why the order of the three shifts doesn't matter",
      html: `<p>Inside a clocked process, every right-hand side reads the value from the start of the edge. So
      <code>r0(2) &lt;= r0(1)</code> and <code>r0(1) &lt;= r0(0)</code> can appear in either order and the shift
      still works. If you wrote this with variables it would matter enormously, and one of those two behaviours is
      what you want here.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/33-image-processing/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/33-image-processing/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
        {
          path: "modules/33-image-processing/examples/ex1_line_buffer.vhd",
          note: "Referenced by the coursework — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/33-image-processing/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m33", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "why_lines", label: "I can explain why two line buffers replace a whole frame of storage" },
        { id: "readfirst", label: "I understand why the read must come before the write for a line buffer to delay" },
        { id: "balance", label: "I can count the registers on each tap path and say why they must be equal" },
        { id: "widths", label: "I resize before adding, and can say what happens if I don't" },
        { id: "windows", label: "All twelve interior windows come out correct" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Nine shift assignments and one wide sum. The interesting part is what was already given: the
      <code>pix_d1</code>/<code>pix_d2</code>/<code>row1_d</code> chain, without which the three rows never line
      up.</p>`,
      files: ["modules/33-image-processing/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "What this becomes",
      html: `<p>Replace the plain sum with nine multiplies against a coefficient kernel and you have a general 3x3
      convolution: blur, sharpen, emboss, Sobel edge detection. The structure does not change at all — only the
      nine constants do, which is exactly the relationship Module 11's FIR has to its coefficients, one dimension
      up.</p>`,
    },
  ],

  quiz: [
    {
      q: "Why does a streaming 3x3 filter need only two line buffers rather than a frame store?",
      options: [
        "It doesn't; a frame store is always required for 2D filtering",
        "Because FPGAs cannot address external memory",
        "Because 3x3 filters are separable",
        "Because the only pixels it needs are the current one and those from one and two rows ago — two rows of history, a few kB, instead of a whole frame and a frame of latency",
      ],
      correct: 3,
    },
    {
      q: "In the line buffer, why must the read come before the write to the same address?",
      options: [
        "It makes no difference either way",
        "To avoid a simulation race",
        "Because block RAM cannot write and read on the same cycle",
        "Read-first returns the value written one full row earlier, which is the delay you want; write-first would return the pixel going in now",
      ],
      correct: 3,
    },
    {
      q: "Two line buffers are cascaded, the current row tapped straight from the input. What is wrong?",
      options: [
        "The second line buffer will overflow",
        "The current row will be one row too late",
        "Nothing, this is the standard structure",
        "The three tap paths have different register counts — 0, W and 2W+1 — so the rows are offset from each other and the 'window' is a diagonal stripe that still produces plausible sums",
      ],
      correct: 3,
      explain:
        "The second buffer is fed from an already-registered signal, so it inherits an extra cycle. Balancing the taps is Module 10's pipeline balancing in two dimensions.",
    },
    {
      q: "Nine 8-bit pixels are summed. What goes wrong if each term isn't resized before adding?",
      options: [
        "The synthesiser infers a DSP block unnecessarily",
        "Nothing; VHDL widens automatically",
        "Intermediate sums wrap at 8 bits, producing an image full of wrapped values that looks almost right",
        "The sum becomes signed",
      ],
      correct: 2,
    },
    {
      q: "Inside a clocked process, does the order of `r0(2) <= r0(1); r0(1) <= r0(0);` matter?",
      options: [
        "No — both right-hand sides read the value from the start of the edge, so the shift works either way. With variables it would matter enormously",
        "Only if the array is longer than three elements",
        "Yes, but only in simulation",
        "Yes — the second would overwrite the first",
      ],
      correct: 0,
    },
    {
      q: "What should a 3x3 filter output at the frame border, where part of the window falls outside the image?",
      options: [
        "There is no single correct answer: replicate the edge, treat outside as zero, or mark the output invalid. What matters is deciding deliberately rather than silently emitting sums over pixels that never existed",
        "Zero, always — it's the only correct answer",
        "The average of the pixels that are inside",
        "The unfiltered input pixel",
      ],
      correct: 0,
    },
  ],
};

export default M33;
