/* ============================================================
   Module 21 — Correlation & Adaptive Filters

   Where DSP stops being fixed-function. Everything up to here computed
   the same thing on every sample; a correlator asks a question about
   the signal, and an adaptive filter changes itself based on the
   answer.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M21: ModuleInput = {
  id: "m21",
  index: 21,
  group: "DSP CORE",
  title: "Correlation & Adaptive Filters",
  tagline:
    "Finding a known signal buried in noise, and building a filter that works out its own coefficients — the point where a design starts responding to what it is given.",

  theory: [
    { kind: "heading", level: 2, text: "21.1 — A different kind of question" },
    {
      kind: "prose",
      html: `<p>Every design in this course so far has been fixed-function. A filter computes the same weighted sum
      on every sample, whatever the signal does. That is a strength — it is predictable, and it is why the timing
      analysis in Module 2 means anything.</p>
      <p>This module is about two ways of stepping outside it. <strong>Correlation</strong> asks a question about
      the signal: <em>where is this pattern?</em> <strong>Adaptive filtering</strong> goes further and lets the
      answer change the filter. Between them they cover most of what a receiver does that is not filtering.</p>`,
    },
    { kind: "heading", level: 2, text: "21.2 — A correlator is a FIR filter, backwards" },
    {
      kind: "prose",
      html: `<p>Cross-correlating a signal against a known pattern <code>p</code> is</p>
      <p style="text-align:center;font-family:var(--font-mono)">r[n] = &Sigma;<sub>k</sub> x[n+k]&middot;p[k]</p>
      <p>and Module 11's convolution is</p>
      <p style="text-align:center;font-family:var(--font-mono)">y[n] = &Sigma;<sub>k</sub> x[n&minus;k]&middot;h[k]</p>
      <p>The same operation, with the coefficients reversed. Set <code>h[k] = p[N-1-k]</code> and a FIR filter
      <em>is</em> a correlator — no new hardware, no new structure, and everything Module 11, 31 and 32 said about
      FIR filters applies unchanged.</p>
      <p>That equivalence is worth holding onto, because "correlation" sounds like a separate subject and is a
      relabelling.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The matched filter, and why it is optimal",
      html: `<p>If you know exactly what signal you are looking for and the noise is white, the filter that
      maximises signal-to-noise ratio at the sampling instant is the one whose impulse response is that signal,
      time-reversed. Not a good choice among many — <em>the</em> optimal one, provably.</p>
      <p>Which is a satisfying result, because it means the correlator above is not a heuristic. Correlating
      against the thing you want is the best you can do, and everything else is a matter of choosing a pattern
      whose autocorrelation behaves well.</p>
      <p style="margin-bottom:0">Module 25's QPSK pulse shaping is the same idea from the transmit side: a
      root-raised-cosine at each end multiplies to a raised cosine overall, so the receiver's filter is matched to
      the transmitter's pulse.</p>`,
    },
    { kind: "heading", level: 2, text: "21.3 — Codes with good autocorrelation" },
    {
      kind: "viz",
      viz: "barkerCorrelator",
      config: { flips: 0 },
      title: "INTERACTIVE — THE PEAK, AND THE GAP BENEATH IT",
      caption:
        "Slide the code position and the peak follows it, always 7, with nothing else " +
        "above 1. That gap is the point: a Barker code is not remarkable for peaking high, " +
        "it is remarkable for being quiet everywhere else, which is what gives a threshold " +
        "somewhere safe to sit. Corrupt a chip and the peak drops by 2, not 1 \u2014 a wrong " +
        "chip stops adding and starts subtracting. Corrupt two and a sidelobe overtakes the " +
        "peak, at which point the correlator confidently reports the wrong lag. The " +
        "\u22641 bound belongs to the exact sequence; damage it and the guarantee goes " +
        "with it.",
    },
    {
      kind: "prose",
      html: `<p>A correlator peaks where the pattern is. What matters is how far it peaks <em>above everywhere
      else</em>, and that is a property of the pattern rather than of the hardware.</p>
      <p><strong>Barker codes</strong> are the classic answer. Correlate one against itself at any non-zero lag
      and the result is 0 or ±1, while at zero lag it is <code>N</code>. Barker-7 is
      <code>+1 +1 +1 −1 −1 +1 −1</code>, and its full autocorrelation is:</p>`,
    },
    {
      kind: "code",
      name: "Barker-7 autocorrelation",
      lang: "text",
      source: `lag  -6  -5  -4  -3  -2  -1   0  +1  +2  +3  +4  +5  +6
      -1   0  -1   0  -1   0  +7   0  -1   0  -1   0  -1

A peak of 7 and nothing else above 1. That ratio is the
entire reason to send a code rather than a single pulse.`,
    },
    {
      kind: "prose",
      html: `<p>There are only nine known Barker codes, the longest of length 13, which is a real limitation. For
      longer patterns the usual choice is a <strong>PN sequence</strong> from an LFSR — Module 24's design — whose
      autocorrelation is <code>N</code> at zero lag and <code>−1</code> everywhere else. Not quite as clean as a
      Barker code and available at any length you like.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where you have already met this",
      html: `<p>Module 31's receiver found a word boundary by comparing a shift register against a constant. That
      is correlation with a threshold of "all seven bits match" — the most brittle possible detector, and fine
      when the link is clean.</p>
      <p style="margin-bottom:0">A correlator degrades instead of failing. With Barker-7 and a threshold of 5, one
      corrupted symbol out of seven still detects. That is the difference between a link that works and one that
      works when nothing goes wrong.</p>`,
    },
    { kind: "heading", level: 2, text: "21.4 — Timing recovery, which is what this is really for" },
    {
      kind: "prose",
      html: `<p>A receiver does not know when a packet starts. It has a stream of samples and needs to find the
      instant to start counting from.</p>
      <p>So every packet begins with a known <strong>preamble</strong>, and the receiver runs a matched filter for
      it continuously. The correlation peak <em>is</em> the timing: the sample where it crosses threshold marks
      the start, and everything after is counted from there.</p>
      <p>The same machinery gives more than a yes/no. The peak's height estimates signal strength, its position
      between samples estimates fractional timing offset (which is what Module 20's Farrow resampler corrects),
      and the phase of a complex correlation estimates carrier phase offset. One correlator, four answers.</p>`,
    },
    { kind: "heading", level: 2, text: "21.5 — Adaptive filters: LMS" },
    {
      kind: "prose",
      html: `<p>Now the other step. Suppose you do not know the right coefficients — because the channel changed,
      or because it differs for every link. An <strong>adaptive filter</strong> works them out from the signal.</p>
      <p>The Least Mean Squares algorithm is three lines and is the whole subject in miniature:</p>`,
    },
    {
      kind: "code",
      name: "LMS",
      lang: "text",
      source: `y[n] = sum_k w[k]*x[n-k]        the filter, as usual
e[n] = d[n] - y[n]                error against what you WANTED
w[k] = w[k] + mu * e[n] * x[n-k]  nudge each coefficient`,
    },
    {
      kind: "prose",
      html: `<p>Read the third line carefully, because it is the entire idea. Each coefficient moves in proportion
      to the error <em>and</em> to the input sample it was multiplied by. A tap that contributed a lot to a wrong
      answer gets corrected a lot; one that contributed nothing is left alone. Repeat, and the coefficients walk
      downhill towards the values that minimise the squared error.</p>
      <p><code>mu</code> is the step size and is the only thing you tune. Too small and it converges too slowly to
      track a changing channel; too large and it overshoots and diverges. The bound is roughly
      <code>mu &lt; 2 / (N &middot; input power)</code> — note that it depends on the <em>signal</em>, which means
      a design that works on a quiet input can diverge on a loud one.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "What makes LMS hard in fixed point",
      html: `<p>The update <code>mu &middot; e &middot; x</code> is deliberately tiny — that is what makes it
      converge smoothly. In fixed point, tiny means it can round to zero, at which point the filter simply stops
      adapting and sits wherever it happened to be. It looks converged. It is dead.</p>
      <p>The fixes are standard: carry the coefficients with more fractional bits than the datapath, accumulate
      the update at full width and only round when reading, and add <strong>leakage</strong> — multiply the
      coefficients by slightly less than one each step — so an unexcited tap decays instead of drifting on
      rounding noise.</p>
      <p style="margin-bottom:0"><strong>Sign-sign LMS</strong> takes it further: replace both <code>e</code> and
      <code>x</code> with just their signs, so the update becomes an increment or a decrement and the multiplier
      disappears entirely. Converges more slowly and less precisely, and costs almost nothing — the same trade as
      every other multiplier-free structure in this course.</p>`,
    },
    { kind: "heading", level: 2, text: "21.6 — Where adaptive filters actually get used" },
    {
      kind: "prose",
      html: `<ul>
        <li><strong>Channel equalisation.</strong> A wire or a radio path smears symbols into each other. Send a
        known training sequence, let LMS learn the inverse, then switch <code>d[n]</code> to the receiver's own
        decisions and keep adapting — "decision-directed" mode.</li>
        <li><strong>Echo cancellation.</strong> You know what you transmitted, so you can learn the echo path and
        subtract it. Every speakerphone.</li>
        <li><strong>Noise cancellation.</strong> With a reference microphone hearing only the noise, LMS learns
        the path from reference to primary and removes what it predicts.</li>
        <li><strong>Interference nulling.</strong> Adapt to place a null at whatever frequency is currently
        jamming you, without being told where it is.</li>
      </ul>
      <p>The common shape: something you know, something you want, and a filter that closes the gap. Which is also
      why an adaptive filter is a control loop and inherits every stability question that implies.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Extend the coursework's correlator to run continuously over a stream containing several packets and
      count detections. Then add noise — a PRBS from Module 24, scaled — and find the amplitude at which the false
      alarm rate becomes unacceptable.</p>
      <p style="margin-bottom:0">That experiment is what a detection threshold actually is: not a number someone
      chose, but a position on a curve trading missed packets against false alarms. Moving it is a system decision
      and not a hardware one.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "The correlator is the example" },
    {
      kind: "prose",
      html: `<p>The coursework builds a Barker-7 matched filter, and it is worth noticing before you start that it
      contains <strong>no multiplier at all</strong>. Every coefficient is +1 or −1, so each tap is an add or a
      subtract: seven terms, six adder inputs, no DSP block.</p>
      <p>That is the same observation as Module 13's CIC, Module 16's 4-point FFT and Module 1's LUT explorer,
      arriving for the fourth time. A great deal of signal processing turns out to be addition once the constants
      are chosen well — and choosing them well is Module 19.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Three streams, because a detector has three jobs",
      html: `<p>The testbench checks that the design <strong>finds</strong> the code, <strong>still finds</strong>
      it with a symbol corrupted, and <strong>does not find</strong> a different code. The middle one catches a
      threshold written as an equality; the last one catches a detector that always fires.</p>
      <p style="margin-bottom:0">Checking only the first would pass a design that says "yes" to everything, and
      that design looks perfect on a clean simulation.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — a Barker-7 matched filter" },
    {
      kind: "prose",
      html: `<p>Find a known 7-symbol code in a stream, with a peak seven times the sidelobes, using seven adders
      and nothing else.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>A 7-deep delay line — the same shape as Modules 11 and 19.</li>
        <li>The correlation sum, using the code <strong>reversed</strong> as coefficients. Satisfy yourself which
        way round it goes before relying on it; Barker-7 is nearly symmetric, which makes it easy to get away with
        being wrong for the wrong reason.</li>
        <li>A <code>detect</code> output, high when the correlation reaches the threshold of 5.</li>
      </ol>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "A threshold, not an equality",
      html: `<p>Testing <code>corr = 7</code> passes the clean case and fails everything else. Real samples are
      never exactly ±1 — they arrive from an ADC, through a channel, after a filter — so a perfect correlation
      never happens outside a simulation.</p>
      <p style="margin-bottom:0">The threshold of 5 out of 7 is what lets one corrupted symbol through, and that
      tolerance is the entire reason to send a code rather than a single pulse.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/21-correlation/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/21-correlation/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/21-correlation/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m21", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "equiv", label: "I can show that a correlator is a FIR filter with reversed coefficients" },
        { id: "matched", label: "I know what a matched filter is and why it's optimal rather than merely good" },
        { id: "barker", label: "I can state Barker-7's autocorrelation and say why that ratio matters" },
        { id: "nomult", label: "I noticed the correlator contains no multiplier, and can say why" },
        { id: "threshold", label: "I understand why the threshold is a comparison and not an equality" },
        { id: "timing", label: "I can explain how a correlation peak provides timing, amplitude and phase at once" },
        { id: "lms", label: "I can write the three lines of LMS and explain what the update line does" },
        { id: "mu", label: "I know what bounds the step size, and why that bound depends on the signal" },
        { id: "fixedpt", label: "I understand why a fixed-point LMS can silently stop adapting, and the three standard fixes" },
        { id: "works", label: "My correlator passes all five checks, including the one that must NOT fire" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Two forms of the sum are shown: the loop you would write, and the same thing with the
      multiplications removed by hand, so you can see there was never a multiplier to begin with.</p>`,
      files: ["modules/21-correlation/solutions/coursework_solution.vhd"],
    },
  ],

  quiz: [
    {
      q: "What's the relationship between correlation and convolution?",
      options: [
        "Correlation is convolution performed twice",
        "They're unrelated operations requiring different hardware",
        "Convolution works in the frequency domain, correlation in time",
        "The same operation with the coefficients reversed — so a FIR filter with h[k] = p[N-1-k] IS a correlator, and no new structure is needed",
      ],
      correct: 3,
    },
    {
      q: "In white noise, the filter that maximises SNR at the sampling instant is:",
      options: [
        "A narrowband filter centred on the signal's frequency",
        "Whichever filter has the most taps",
        "The matched filter — the known signal, time-reversed. Provably optimal rather than merely a good choice",
        "A lowpass filter at the symbol rate",
      ],
      correct: 2,
    },
    {
      q: "Why send a Barker code rather than a single pulse?",
      options: [
        "It uses less transmit power",
        "Barker codes are easier to generate",
        "It halves the required bandwidth",
        "Its autocorrelation peaks at N and is 0 or ±1 everywhere else — so the detector sees a sharp peak well above everything, which a single pulse cannot give you",
      ],
      correct: 3,
    },
    {
      q: "A Barker-7 correlator contains how many multipliers?",
      options: [
        "None. Every coefficient is +1 or −1, so each tap is an add or a subtract — seven terms and no DSP block",
        "Seven, one per tap",
        "Four, after exploiting symmetry",
        "One, reused across seven cycles",
      ],
      correct: 0,
    },
    {
      q: "Why is the detection threshold a comparison rather than a test for exact equality with N?",
      options: [
        "For simulation speed",
        "Real samples are never exactly ±1 — they come from an ADC through a channel and a filter — so a perfect correlation never occurs outside simulation. The margin is what tolerates a corrupted symbol",
        "Equality would work; the comparison is just simpler to write",
        "Because the correlator's output is unsigned",
      ],
      correct: 1,
    },
    {
      q: "How does M31's comma detector differ from a matched filter?",
      options: [
        "M31's works on complex signals and this doesn't",
        "The comma detector is more robust to noise",
        "M31 compares a shift register against a constant, which is correlation with a threshold of 'all bits match' — the most brittle possible detector. A correlator degrades instead of failing",
        "They're identical",
      ],
      correct: 2,
    },
    {
      q: "What does a correlation peak give a receiver, beyond 'the packet is here'?",
      options: [
        "The channel's impulse response",
        "Its height estimates signal strength, its position between samples estimates fractional timing offset, and the phase of a complex correlation estimates carrier phase. One correlator, four answers",
        "The data rate",
        "Nothing else — it's a binary detection",
      ],
      correct: 1,
    },
    {
      q: "In the LMS update w[k] += mu·e[n]·x[n−k], why is the input sample in the product?",
      options: [
        "It's a convention with no functional significance",
        "To keep the coefficients bounded",
        "To normalise the step size",
        "So each coefficient moves in proportion to how much it contributed to the error — a tap fed a large sample gets corrected a lot, one fed nothing is left alone",
      ],
      correct: 3,
    },
    {
      q: "What bounds the LMS step size mu, and why is that awkward?",
      options: [
        "Nothing bounds it; larger is always faster",
        "The filter length alone, so it's a fixed design-time constant",
        "Roughly 2/(N · input power) — it depends on the SIGNAL, so a design that's stable on a quiet input can diverge on a loud one",
        "The coefficient word length",
      ],
      correct: 2,
    },
    {
      q: "A fixed-point LMS filter stops improving and its coefficients stop moving. What's the likely cause?",
      options: [
        "It has converged correctly",
        "The update mu·e·x has rounded to zero, so the filter stopped adapting and sits wherever it happened to be — it looks converged and is dead",
        "The error signal has saturated",
        "The step size is too large",
      ],
      correct: 1,
      explain:
        "Fixes: more fractional bits on the coefficients than the datapath, accumulate the update at full width, and add leakage so an unexcited tap decays rather than drifting.",
    },
    {
      q: "What does sign-sign LMS trade away, and what does it buy?",
      options: [
        "It converges faster but needs more memory",
        "Nothing — it's strictly better",
        "It replaces both e and x with their signs, so the update becomes an increment or decrement and the multiplier disappears — at the cost of slower, less precise convergence",
        "It only works for real-valued signals",
      ],
      correct: 2,
    },
    {
      q: "What do equalisation, echo cancellation and noise cancellation have in common?",
      options: [
        "They all operate in the frequency domain",
        "Something you know, something you want, and a filter that closes the gap — which also makes an adaptive filter a control loop, with every stability question that implies",
        "They all need a matched filter first",
        "They all require a training sequence",
      ],
      correct: 1,
    },
  ],
};

export default M21;
