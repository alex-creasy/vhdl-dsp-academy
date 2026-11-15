/* ============================================================
   Module 18 — Fixed-Point FFT: Scaling, Noise & Windowing

   Two ways an FFT gives a perfectly-computed wrong answer, and this
   module is both of them.

   The window half exists because the course had NOTHING on it. Not one
   module mentioned Hann, leakage or scalloping loss, which for a course
   that teaches DSP by application is a hole rather than an omission.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M18: ModuleInput = {
  id: "m18",
  index: 18,
  group: "DSP CORE",
  title: "Fixed-Point FFT: Scaling, Noise & Windowing",
  tagline:
    "Two ways to compute a transform perfectly and get the wrong answer: run out of bits, or ask the wrong question. Both have standard fixes and neither is optional.",

  theory: [
    { kind: "heading", level: 2, text: "18.1 — The numbers do not fit" },
    {
      kind: "prose",
      html: `<p>Everything in Modules 16 and 17 assumed the arithmetic works. It does not, and the reason is one
      line from the butterfly walkthrough: a twiddle has magnitude exactly 1, so <code>W·B</code> is the same size
      as <code>B</code>, and <code>A + W·B</code> can therefore be <strong>twice</strong> either input.</p>
      <p>One bit per stage. <code>log2(N)</code> bits in total. A 16-bit input to a 1024-point transform can need
      26 bits at the output, and that is not a pessimistic bound — a full-scale DC input hits it exactly, because
      bin 0 is literally the sum of every sample.</p>`,
    },
    {
      kind: "viz",
      viz: "fftScaling",
      config: {},
      title: "INTERACTIVE — THE THREE WAYS TO HANDLE IT",
      caption:
        "Slide N and switch strategy. Full growth is exact and enormous; scaling every stage is uniform and " +
        "throws away a bit per stage; block floating point is the compromise everyone actually ships.",
    },
    { kind: "heading", level: 2, text: "18.2 — Scaling schedules, and why FFT IP gets called noisy" },
    {
      kind: "prose",
      html: `<p><strong>Scale every stage</strong> — shift right by one after each butterfly — makes overflow
      impossible and the hardware uniform. It also discards an LSB per stage, so a 16-bit broadband input — an
      impulse, or noise — arrives at the output of a 1024-point transform with about 6 bits of signal left in each
      bin. A tone gathered into one bin keeps far more, because its energy adds up in that bin as fast as the
      shifts take it away. Small inputs are simply destroyed.</p>
      <p>This is the default in a lot of IP, and it is why people say the FFT core is noisy. The core is doing
      exactly what it was configured to do; the configuration threw the signal away.</p>
      <p>A <strong>scaling schedule</strong> is the middle ground: shift at some stages and not others, chosen
      from what you know about the input. Vivado's FFT core takes this as a per-stage bit pattern, and getting it
      wrong in the safe direction costs SNR while getting it wrong in the other direction overflows — which in
      two's complement means a large positive value wrapping to a large negative one, mid-transform, with the
      error then propagating through every remaining stage.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Overflow in an FFT does not look like overflow",
      html: `<p>Wrap one value in stage 3 of ten and the error is spread across the remaining seven stages by the
      butterflies. What comes out is not a spike in one bin — it is a raised noise floor across the whole
      spectrum, which looks exactly like a poor ADC or a bad ground.</p>
      <p style="margin-bottom:0">This is why every real core has an overflow flag, and why ignoring it is a
      mistake you make once. Module 9's saturating adder is the alternative: clipping degrades gracefully and
      wrapping does not.</p>`,
    },
    { kind: "heading", level: 2, text: "18.3 — Block floating point" },
    {
      kind: "prose",
      html: `<p>Check each stage for how close it came to overflowing, and shift only when it actually needs to —
      recording the number of shifts as a single exponent shared by the whole block.</p>
      <p>The datapath stays a fixed width, so the hardware is as uniform as the scale-everything approach. The
      precision is close to full growth for any signal that does not need the headroom, which is most of them. The
      cost is the detection logic, one cycle of look-ahead, and an exponent that everything downstream must
      honour — a magnitude computed from a block-floating-point FFT is meaningless until you have applied it.</p>
      <p>It is a genuinely elegant answer, and it is what "block exponent" means on an IP core's port list.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Where the noise actually comes from",
      html: `<p>Three separate sources, worth keeping apart because they behave differently:</p>
      <ul>
        <li><strong>Input quantisation</strong> — fixed, <code>6.02N + 1.76</code> dB from Module 9, and nothing
        the FFT does changes it.</li>
        <li><strong>Rounding in the butterflies</strong> — one rounding per stage per value, accumulating as a
        random walk, so it grows as <code>sqrt(log2(N))</code> rather than linearly. Truncating instead of
        rounding turns this into a DC bias that lands squarely in bin 0.</li>
        <li><strong>Twiddle quantisation</strong> — multiplicative, and the reason Module 17 insists twiddles get
        more bits than the data.</li>
      </ul>
      <p style="margin-bottom:0">A useful rule: with rounding and a sensible scaling schedule, an
      <code>N</code>-point fixed-point FFT loses roughly <code>log2(N)/2</code> bits of SNR relative to the input.
      Ten stages costs about five bits, which is why 16-bit data through a 1024-point transform is a reasonable
      design and 8-bit data is not.</p>`,
    },
    { kind: "heading", level: 2, text: "18.4 — The other way to be exactly wrong" },
    {
      kind: "prose",
      html: `<p>Everything above is about bits. This half is about a mistake that survives infinite precision.</p>
      <p>The DFT assumes the <code>N</code> samples you gave it are one period of something periodic. It has no
      other option — it only ever saw those samples. So it treats the block as repeating forever, and if the
      signal does not complete a whole number of cycles in the window, the joins do not match. The transform of a
      signal with a step discontinuity in it has energy everywhere.</p>
      <p>That smear is <strong>spectral leakage</strong>, and it is the reason a perfectly good FFT can report a
      noise floor 13 dB down from a clean sine wave.</p>`,
    },
    {
      kind: "viz",
      viz: "spectralLeakage",
      config: {},
      title: "INTERACTIVE — SLIDE OFF A BIN AND WATCH THE SPECTRUM SMEAR",
      caption:
        "Exactly on a bin the transform is a single clean spike, which is the case textbooks draw and real " +
        "signals almost never do. A quarter of a bin off and the energy is everywhere. The arithmetic is " +
        "identical in both cases.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "Why on-bin is the unrealistic case",
      html: `<p>A tone lands exactly on a bin only when its frequency is an exact multiple of
      <code>fs/N</code>. That happens when you generate the test signal from the same clock that samples it — in
      other words, in a simulation. Real signals arrive at whatever frequency they please.</p>
      <p style="margin-bottom:0">Which means leakage is the normal case and the clean spike is the exception, and
      a design verified only against on-bin tones has been verified against the one input that cannot occur.</p>`,
    },
    { kind: "heading", level: 2, text: "18.5 — Windows: what they are and what they cost" },
    {
      kind: "prose",
      html: `<p>The fix is to taper the block's ends to zero, so there is no discontinuity where it wraps. That
      taper is a <strong>window</strong>, and applying one is a single multiply per sample.</p>
      <p>It is not free, and the cost is not subtle. Tapering the ends throws away most of the block's energy and
      smears each tone across more bins. Every window is a position on one trade:</p>
      <ul>
        <li><strong>Peak sidelobe</strong> — how far down the leakage floor is. Lower is better for seeing a weak
        tone beside a strong one.</li>
        <li><strong>Main lobe width</strong> — how many bins one tone occupies. Narrower is better for separating
        two tones close together.</li>
      </ul>
      <p>No window wins both. Choosing one is choosing which of those two problems you have.</p>`,
    },
    {
      kind: "viz",
      viz: "windowCompare",
      config: {},
      title: "INTERACTIVE — SIX WINDOWS, AND THE FIGURES THAT DECIDE BETWEEN THEM",
      caption:
        "Every number here is computed from the window's own coefficients, and the test suite checks them " +
        "against Harris's 1978 table \\u2014 which is where every textbook's version of this table comes from.",
    },
    { kind: "heading", level: 3, text: "The four figures, and what each is for" },
    {
      kind: "prose",
      html: `<table style="width:100%;border-collapse:collapse;font-size:13.5px">
        <tr style="color:var(--text-dim);text-align:left">
          <th style="padding:4px 8px">Window</th>
          <th style="padding:4px 8px">Sidelobe</th>
          <th style="padding:4px 8px">−3 dB width</th>
          <th style="padding:4px 8px">Coherent gain</th>
          <th style="padding:4px 8px">ENBW</th>
          <th style="padding:4px 8px">Scalloping</th>
        </tr>
        <tr><td style="padding:4px 8px">Rectangular</td><td>−13.3 dB</td><td>0.89 bins</td><td>1.00</td><td>1.00</td><td>−3.92 dB</td></tr>
        <tr><td style="padding:4px 8px">Hann</td><td>−31.5 dB</td><td>1.44</td><td>0.50</td><td>1.50</td><td>−1.42 dB</td></tr>
        <tr><td style="padding:4px 8px">Hamming</td><td>−42.7 dB</td><td>1.30</td><td>0.54</td><td>1.36</td><td>−1.78 dB</td></tr>
        <tr><td style="padding:4px 8px">Blackman</td><td>−58.1 dB</td><td>1.68</td><td>0.42</td><td>1.73</td><td>−1.10 dB</td></tr>
        <tr><td style="padding:4px 8px">Blackman-Harris</td><td>−92 dB</td><td>1.90</td><td>0.36</td><td>2.00</td><td>−0.83 dB</td></tr>
        <tr><td style="padding:4px 8px">Flat-top</td><td>−88 dB</td><td>3.72</td><td>0.21</td><td>3.83</td><td>−0.01 dB</td></tr>
      </table>
      <p style="margin-top:12px"><strong>Coherent gain</strong> is what the window does to a tone's amplitude —
      the mean of the coefficients. A Hann-windowed sine reads half its true height, so you divide by 0.5 to get
      the level back. Forgetting this is the single most common windowing mistake, and it produces an answer that
      is wrong by exactly a factor of two, which looks like a units error rather than a bug.</p>
      <p><strong>ENBW</strong> (equivalent noise bandwidth) is how many bins' worth of noise each bin collects.
      It is what you divide by when converting a spectrum to a noise density in V/√Hz, and it is why a broadband
      noise measurement and a tone measurement need different corrections from the same data.</p>
      <p><strong>Scalloping loss</strong> is how much a tone loses by sitting exactly between two bins. For a
      rectangular window that is 3.9 dB — a tone can read 36% low purely because of where it happened to fall.
      For a flat-top it is 0.01 dB, which is the entire reason that window exists.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Which one should you actually use?",
      html: `<p><strong>Hann</strong>, unless you have a specific reason. It is the default in almost every tool,
      its sidelobes fall away quickly, and its main lobe is tolerable.</p>
      <p><strong>Flat-top</strong> if you are measuring how big a tone is rather than where it is — calibration,
      instrumentation, anything reporting a level. Its 0.01 dB scalloping is worth four bins of resolution.</p>
      <p><strong>Blackman-Harris</strong> if you need to see something 80 dB down. Bear in mind that is below the
      noise floor of most 16-bit ADCs, so it is often more window than the data can justify.</p>
      <p style="margin-bottom:0"><strong>Rectangular</strong> — which is to say none — only when the signal is
      genuinely periodic in the block. That is a synthetic test or a tone locked to the sample clock, and almost
      nothing else.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "A window cannot fix resolution",
      html: `<p>Windows reduce leakage. They do not, and cannot, help you separate two tones closer together than
      <code>fs/N</code> — in fact every window makes that <em>worse</em>, because the main lobe gets wider.</p>
      <p style="margin-bottom:0">Resolution comes from the length of the block and nothing else. If two tones are
      too close, the answer is more samples, not a cleverer window. People reach for the window because it is the
      knob in front of them.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Take Module 16's 4-point FFT and feed it a sine at exactly bin 1, then at bin 1.5. Four points is
      too few for the second to look like anything, which is itself the lesson — then do the same in Python at
      N=1024 and watch the noise floor of a perfect transform rise by 40 dB purely from the frequency being
      wrong.</p>
      <p style="margin-bottom:0">Then apply a Hann window and watch it fall again, and measure the peak: it will
      be half what it was, which is coherent gain, and dividing by 0.5 recovers it.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example — the arithmetic, before any hardware" },
    {
      kind: "prose",
      html: `<p>This module's worked material is the two interactive figures above rather than a VHDL listing, and
      deliberately so. Scaling strategy and window choice are decisions made in a spreadsheet or a Python session
      before a line of RTL exists — and both are decided by numbers you can compute in a minute and cannot
      usefully guess.</p>
      <p>What <em>is</em> hardware is applying the window, which is the coursework. It is one multiply, one small
      ROM, and a counter, and it decides whether everything downstream of it answers your question.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "The figures are checked, not asserted",
      html: `<p>Every number in section 18.5's table is computed from the window's own coefficients by the test
      suite and compared against Harris's 1978 paper — peak sidelobe, coherent gain, ENBW and scalloping loss, for
      five windows. Agreement to a tenth of a dB across all of them is not something a wrong implementation
      achieves by luck.</p>
      <p style="margin-bottom:0">There is also a test asserting that as sidelobes go down, noise bandwidth goes
      up, for four windows in order. If a window ever appeared to beat another on both, one of them would be
      wrong.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — apply a window to a stream" },
    {
      kind: "prose",
      html: `<p>One coefficient per sample from a small ROM, one multiply, and a round back to the input width.
      That is a window in hardware, in its entirety.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>A window-position counter, wrapping at <code>N</code>, respecting <code>reset</code> and
        <code>en</code>.</li>
        <li>The multiply: the input sample times the Q1.15 coefficient at the current position.</li>
        <li>Round half up before shifting back down — <code>(x·w + 2¹⁴) / 2¹⁵</code> — and register the result
        along with <code>valid</code>.</li>
      </ol>
      <p>The rounding matters more here than usual. Every window coefficient is positive, so truncation's
      downward bias does not cancel across the block — it accumulates into a DC term that lands squarely in
      bin 0 of the transform. Module 9's section 9.13, arriving with a consequence.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/18-fixed-point-fft/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/18-fixed-point-fft/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/18-fixed-point-fft/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m18", label: "Simulate your coursework attempt" },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why the testbench drives a constant",
      html: `<p>Feed a constant and the output <em>is</em> the window, scaled. Every property becomes directly
      checkable: the shape, the symmetry, the zeros at both ends, and the block sum — which is coherent gain
      times <code>N</code>, so it is the table in section 18.5 measured by the simulator.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The two failures worth understanding",
      html: `<p><strong>An asymmetric window</strong> — a counter that wraps one sample early or late — puts a
      small step at every block boundary. A step is broadband, so it lands in every bin at once, and what you see
      is a raised noise floor rather than the off-by-one it actually is.</p>
      <p style="margin-bottom:0"><strong>Ignoring <code>en</code></strong> gives you a perfectly good window
      applied to the wrong samples. Every downstream spectrum is subtly wrong and nothing anywhere points at the
      cause. The testbench stalls the stream deliberately and checks the position freezes.</p>`,
    },
    {
      kind: "checklist",
      items: [
        { id: "growth", label: "I can explain why an FFT grows by log2(N) bits, and why a DC input hits that bound exactly" },
        { id: "schedules", label: "I know the three scaling strategies and what each costs" },
        { id: "overflow", label: "I understand why FFT overflow shows up as a raised noise floor rather than a spike" },
        { id: "bfp", label: "I can explain block floating point and why the exponent must reach everything downstream" },
        { id: "leakage", label: "I can explain leakage from the DFT's periodicity assumption, without using the word 'window'" },
        { id: "onbin", label: "I understand why an on-bin tone is the unrealistic case, not the normal one" },
        { id: "trade", label: "I can state the sidelobe/main-lobe trade and name a window at each end of it" },
        { id: "cg", label: "I know what coherent gain is and that forgetting it makes a Hann-windowed tone read half height" },
        { id: "flattop", label: "I can say why an instrument measuring amplitude uses a flat-top window" },
        { id: "resolution", label: "I know that a window cannot improve resolution, and what actually does" },
        { id: "works", label: "My windowing block passes all six checks, including the stall" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Twenty lines, one multiplier and a sixteen-entry table — the whole difference between an FFT that
      answers your question and one that answers a different one very accurately.</p>`,
      files: ["modules/18-fixed-point-fft/solutions/coursework_solution.vhd"],
    },
  ],

  quiz: [
    {
      q: "Why does an FFT grow by log2(N) bits, and is that a pessimistic bound?",
      options: [
        "It grows because rounding error accumulates through the stages, and the bound is very pessimistic: real signals never line up the way the worst case assumes",
        "It grows because the twiddle factors have magnitude slightly greater than one after quantisation, so each stage scales the block up a little",
        "A twiddle has magnitude 1, so A + W\u00b7B can be twice either input — one bit per stage. Exact, not pessimistic: a full-scale DC input hits bin 0 precisely",
        "It does not grow at all: the FFT is magnitude-preserving, and any widening in a real core is headroom for the twiddle quantisation rather than for the signal",
      ],
      correct: 2,
      explain:
        "A twiddle has magnitude exactly 1, so W·B is as large as B and A + W·B can be twice the larger input: one bit of growth per butterfly stage, log2(N) bits in all. The bound is reached exactly, not just in theory: a full-scale DC input puts the sum of all N samples into bin 0, which is N times full scale. Rounding error is a separate, much smaller effect, and quantised twiddles are not what makes the values grow.",
    },
    {
      q: "Why do people say FFT IP cores are noisy?",
      options: [
        "Because the twiddle factors are quantised, and an angle error that is multiplicative compounds across the stages into a raised floor across the spectrum",
        "Scale-every-stage is a common default and drops an LSB per stage, so a 16-bit broadband input through 1024 points can keep only about 6 bits",
        "Because fixed-point arithmetic is inherently noisy, and an FFT performs enough operations for the quantisation error to become visible above the signal",
        "Because the widely used cores share a genuine implementation defect in their rounding, which is why a floating-point reference always looks cleaner",
      ],
      correct: 1,
      explain:
        "Scaling every stage shifts right by one after each butterfly, which rules out overflow but throws away the bottom bit ten times in a 1024-point transform. A full-scale 16-bit impulse, for example, comes out as values around 2^5 in every bin, the 'about 6 bits' here; a tone gathered into one bin keeps more, but small and broadband inputs lose most of their precision. The core is doing what it was configured to do, so it is a configuration choice, not a defect; twiddle quantisation is real but far smaller.",
    },
    {
      q: "What does overflow inside an FFT look like on the output spectrum?",
      options: [
        "Only bin 0 is affected, since that is where the sum of every sample lands and therefore the only bin that can exceed the datapath's range",
        "The output collapses to zero, because a wrapped value propagates through the remaining stages and cancels against its own negative in the next butterfly",
        "A large spike in a single bin, at the frequency whose butterfly overflowed, which is why an overflow is usually mistaken for a spurious tone",
        "A raised noise floor across the whole spectrum, because the butterflies spread the error over every remaining stage — it looks like a poor ADC or a bad ground",
      ],
      correct: 3,
      explain:
        "A value that wraps in an early stage becomes a large error, and every remaining layer of butterflies mixes it into more outputs, so by the end it is spread across every bin. The spectrum shows a raised noise floor everywhere, which looks like a poor ADC or a bad ground rather than an arithmetic fault. A single spike would be easy to spot; the spread is what makes FFT overflow hard to diagnose, and why cores have an overflow flag.",
    },
    {
      q: "What is block floating point?",
      options: [
        "Using IEEE-754 floating-point arithmetic inside the transform, with the exponent handled per sample by the multiplier and adder",
        "Processing the signal in finite blocks rather than as a continuous stream, so that each block's scaling can be chosen independently",
        "A fixed scaling schedule of one right-shift per stage, applied whether or not the stage's output actually needed the headroom it creates",
        "Keeping the datapath a fixed width but shifting only when a stage needs it, and recording the shift count as one exponent shared by the whole block",
      ],
      correct: 3,
      explain:
        "And the exponent has to reach everything downstream — a magnitude from a BFP FFT is meaningless until it's applied.",
    },
    {
      q: "Where does spectral leakage come from?",
      options: [
        "From rounding in the butterflies, whose error is spread across the output bins by the same combining that spreads the signal itself",
        "From an accumulator that is too narrow, so the largest partial sums wrap and deposit their error in bins other than the one being computed",
        "From quantisation of the twiddle factors, which rotates each partial product slightly and smears energy into the neighbouring bins",
        "The DFT can only assume its N samples are one period of something periodic. If the signal does not complete a whole number of cycles, the ends do not match",
      ],
      correct: 3,
      explain:
        "It survives infinite precision — which is what makes it a different class of problem from everything else in this module.",
    },
    {
      q: "Why is a tone landing exactly on a bin the UNREALISTIC case?",
      options: [
        "It is not unrealistic: most tones of interest are generated by an oscillator locked to the sampling clock, so on-bin is the normal case in a real system",
        "It needs the frequency to be an exact multiple of fs/N, which happens when the test signal comes from the same clock that samples it — that is, in a simulation",
        "Because applying a window shifts the apparent frequency of a tone by half a bin, so a tone that starts on-bin no longer is by the time it is transformed",
        "Because a converter always introduces a small frequency offset of its own, so a tone that is on-bin at the source is off-bin by the time it is sampled",
      ],
      correct: 1,
      explain:
        "A tone lands exactly on a bin only when its frequency is an exact multiple of fs/N, so that a whole number of cycles fits in the block. That happens naturally when the test signal is generated from the same clock and counter that samples it, which is what a testbench does. A real signal from outside has no reason to line up with the sampling clock, so in practice it falls between bins and shows leakage and scalloping.",
    },
    {
      q: "A Hann-windowed sine reads half its true amplitude. What's going on?",
      options: [
        "Scalloping loss, because the tone has fallen between two bins and each of them shows only part of its energy rather than the whole of it",
        "The FFT's scaling schedule has shifted the result down by one bit, which is exactly a factor of two and is easily mistaken for a windowing effect",
        "Coherent gain: the mean of the window coefficients is 0.5, so you divide by it to recover the level. Forgetting it looks like a units error rather than a bug",
        "The window has genuinely attenuated the signal by 6 dB, and the measurement is correct — recovering the level needs a wider window, not a correction",
      ],
      correct: 2,
      explain:
        "Multiplying by a window scales every sample by a coefficient between 0 and 1, so a tone's peak bin is reduced by the window's average value, its coherent gain. For Hann that mean is 0.5, so a tone reads half its height (−6 dB) until you divide by 0.5. Scalloping is a different, smaller loss (at most about 1.4 dB for Hann) that depends on where the tone falls between bins; this one is the same for every tone.",
    },
    {
      q: "Why does an instrument measuring a tone's amplitude use a flat-top window?",
      options: [
        "It has the lowest sidelobes of any common window, so energy from elsewhere in the spectrum cannot raise the reading of the tone being measured",
        "It has the narrowest main lobe of the common windows, so a tone's energy is confined to fewer bins and its peak reads closer to the true level",
        "Its scalloping loss is 0.01 dB, so a tone reads the right height wherever it lands between bins — against 3.9 dB for rectangular, which can read 36% low",
        "It is the one window that needs no coherent-gain correction, because its coefficients average to exactly one over the length of the block",
      ],
      correct: 2,
      explain:
        "A flat-top window has an unusually flat main lobe, so a tone reads within about 0.01 dB of its true height whether it lands on a bin or halfway between two. A rectangular window can read up to 3.9 dB low, about 36%, depending on where the tone falls, which is useless for an amplitude measurement. The flat top pays with the widest main lobe of the common windows, and it still needs a coherent-gain correction; low sidelobes are not its distinguishing feature.",
    },
    {
      q: "Two tones are closer together than fs/N. Which window separates them?",
      options: [
        "Flat-top, since it has essentially no scalloping loss and so shows both tones at their correct heights however they fall relative to the bins",
        "None — windows reduce leakage and every one of them makes resolution WORSE by widening the main lobe. Resolution comes from block length and nothing else",
        "Rectangular, since it has the narrowest main lobe of any window and therefore the finest resolution that a block of that length can deliver",
        "Blackman-Harris, since its very low sidelobes stop each tone's leakage from filling the gap between them and hiding the dip in the middle",
      ],
      correct: 1,
      explain:
        "Rectangular does have the narrowest main lobe, but it still can't resolve below fs/N. The answer is more samples. People reach for the window because it's the knob in front of them.",
    },
    {
      q: "Why does rounding rather than truncating matter especially in a windowing block?",
      options: [
        "Every window coefficient is positive, so truncation's downward bias does not cancel across the block — it accumulates into a DC term that lands in bin 0",
        "Because numeric_std requires round-to-nearest for any multiplication whose operands have different fixed-point formats, as the window and data do",
        "Because the coefficients are stored in Q1.15, a format whose smallest representable step is large enough for a truncation to shift the window's shape",
        "It does not matter: the window coefficients are approximate to begin with, so a half-LSB difference in how they are applied is lost in that approximation",
      ],
      correct: 0,
      explain:
        "Truncating always rounds towards minus infinity, so each product is biased by about half an LSB in the same direction. A window's coefficients are all positive, so that bias does not average out across the block but adds up, giving a small DC offset that appears in bin 0. numeric_std does not require any rounding mode, and the coefficients' own accuracy does not hide a systematic bias.",
    },
    {
      q: "Your windowing block's counter wraps one sample early. What do you see downstream?",
      options: [
        "An asymmetric window, so a small step at every block boundary — and a step is broadband, so it lands in every bin at once and reads as a raised noise floor",
        "A frequency offset in every bin, because the block is effectively one sample shorter and the bin spacing fs/N shifts accordingly across the spectrum",
        "An obviously broken output, since the last sample of each block is multiplied by the first coefficient of the next and the discontinuity is unmistakable",
        "Nothing at all: the window is still applied to every sample, and the coefficient each sample receives differs from the intended one by less than an LSB",
      ],
      correct: 0,
      explain:
        "If the counter wraps a sample early, each block gets one coefficient out of place and the window no longer ends where it should, so each block boundary has a small step. A step contains every frequency, so its energy appears across all bins as a raised floor rather than a visible fault. The bin spacing does not change, because the FFT length is still N; the effect is subtle, not obviously broken, which is why it gets past a quick look.",
    },
    {
      q: "ENBW (equivalent noise bandwidth) tells you:",
      options: [
        "The \u22123 dB width of the window's main lobe, which is what sets how far apart two tones must be before they can be told apart in the spectrum",
        "The frequency spacing between adjacent bins, fs/N, which is the finest detail a transform of that block length is able to represent",
        "How many bins' worth of noise each bin collects — what you divide by to convert a spectrum to a noise density, which is why tones and noise need different corrections",
        "The highest frequency the transform can represent without aliasing, which is fs/2 for a real input and the full fs for a complex one",
      ],
      correct: 2,
      explain:
        "ENBW says how wide a rectangular filter collecting the same noise power would be, in bins; for Hann it is 1.5 bins, for rectangular 1. A bin's reading of broadband noise includes that much bandwidth, so to get noise density you divide by ENBW × fs/N. A tone falls in one bin and is corrected by coherent gain instead, which is why tones and noise need different corrections. Bin spacing and main-lobe width are related but different quantities.",
    },
  ],
};

export default M18;
