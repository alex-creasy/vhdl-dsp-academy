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
        "They are unrelated operations needing different hardware: convolution sums products of delayed samples, correlation compares them for similarity",
        "Correlation is convolution applied twice, once forwards and once backwards, which is what makes its output symmetric about the peak",
        "Convolution is a frequency-domain operation and correlation a time-domain one, which is why a correlator is built from a transform pair",
        "The same operation with the coefficients reversed — so a FIR filter with h[k] = p[N-1-k] IS a correlator, and no new structure is needed",
      ],
      correct: 3,
      explain:
        "Correlating x with a pattern p computes the sum of x[n+k]·p[k], and convolving with h computes the sum of x[n−k]·h[k]; reversing the pattern turns one into the other. So a FIR filter whose coefficients are the pattern time-reversed, h[k] = p[N−1−k], outputs the correlation, with the same delay line and multiply-add structure. No new hardware or frequency-domain transform is needed.",
    },
    {
      q: "In white noise, the filter that maximises SNR at the sampling instant is:",
      options: [
        "A narrowband filter centred on the signal's frequency, since concentrating the passband on the signal rejects the most noise per unit of bandwidth",
        "The matched filter — the known signal, time-reversed. Provably optimal rather than merely a good choice among several reasonable ones",
        "Whichever filter has the most taps, because the noise rejection of an FIR filter grows with its length for any fixed transition width",
        "A lowpass filter at the symbol rate, which passes the whole signal while removing everything above the band the symbols can occupy",
      ],
      correct: 1,
      explain:
        "For a known signal in white noise, the filter with the highest output SNR at the sampling instant is the matched filter, whose impulse response is the signal itself reversed in time; this is a proof, not a rule of thumb. It works because the filter weights each instant by how much signal is there, adding signal coherently and noise incoherently. A bandpass or lowpass filter only matches the signal's spectrum, not its shape, and is never better.",
    },
    {
      q: "Why send a Barker code rather than a single pulse?",
      options: [
        "It needs less transmit power for the same detection probability, because the energy is spread over several chips rather than concentrated in one",
        "Its autocorrelation peaks at N and is 0 or \u00b11 everywhere else, so the detector sees a sharp peak well above everything, which a single pulse cannot give",
        "Barker codes are much easier to generate in hardware, being produced by a short shift register rather than by a shaped pulse generator",
        "It halves the bandwidth the packet occupies, since a coded preamble varies more slowly than a single pulse of the same total duration",
      ],
      correct: 1,
      explain:
        "A single pulse correlates with itself to give one peak, but with noise and a received copy that is spread out, that peak is neither tall nor sharp. A Barker code of length N correlates with itself to give a peak of N with sidelobes of magnitude at most 1 everywhere else, so the detector has a tall, sharp peak and a clear time reference. Detection depends on the total energy sent, so the code is not a power saving; it is the sharp peak, far above every sidelobe, that a single pulse cannot give.",
    },
    {
      q: "A Barker-7 correlator contains how many multipliers?",
      options: [
        "Seven, one per tap, since each incoming sample still has to be scaled by its coefficient before the sum is formed",
        "One, reused across seven cycles, which is why a correlator's throughput is a seventh of the sample rate it is fed at",
        "None. Every coefficient is +1 or \u22121, so each tap is an add or a subtract — seven terms and not a DSP block among them",
        "Four, after exploiting the symmetry of the code, which lets three of the seven taps share a multiplier with their mirror partners",
      ],
      correct: 2,
      explain:
        "Each Barker coefficient is +1 or −1, so multiplying a sample by it means either adding the sample or subtracting it. The correlator is therefore seven additions and subtractions, with no multipliers or DSP blocks. Symmetry does not reduce the number of multipliers below zero, and a correlator runs at the full sample rate, one output per input.",
    },
    {
      q: "Why is the detection threshold a comparison rather than a test for exact equality with N?",
      options: [
        "Real samples are never exactly \u00b11 — they arrive through a channel and a filter — so a perfect correlation never happens outside simulation",
        "For simulation speed: a comparison resolves in one delta cycle where an equality test against a wide vector needs the whole word to settle",
        "Because the correlator's output is unsigned, so the negative excursions either side of the peak cannot be tested against a signed constant",
        "Equality would work perfectly well; the comparison is simply easier to write and saves describing the exact peak value in the RTL",
      ],
      correct: 0,
      explain:
        "In simulation with ideal ±1 samples the peak is exactly N, but real samples come through a channel, a filter and an ADC, so they are scaled, noisy and never exactly ±1, and the peak is seldom an exact value. An equality test would almost never fire on real data. A threshold below the ideal peak and well above the sidelobes detects reliably. The choice is about real signals, not simulation speed or signedness.",
    },
    {
      q: "How does M31's comma detector differ from a matched filter?",
      options: [
        "M31 compares a shift register against a constant, which is correlation with a threshold of 'all bits match' — the most brittle detector there is",
        "They are the same thing under two names: an all-bits-match comparison is exactly what a matched filter computes when its coefficients are \u00b11",
        "The comma detector is the more robust of the two under noise, because an exact-match test cannot be fooled by a partial correlation the way a threshold can",
        "M31's operates on a complex signal, where this module's correlator handles a real one and so cannot recover the carrier phase alongside the timing",
      ],
      correct: 0,
      explain:
        "M31's comma detector compares the incoming bits with a fixed pattern and fires only when every bit matches, which is correlation with a threshold of 'all N agree'. A single wrong bit makes it miss, so it is the most fragile detector there is; it works for SerDes because the bit error rate there is extremely low. A matched filter sums soft values and compares against a threshold that tolerates noise, so it is far more robust.",
    },
    {
      q: "What does a correlation peak give a receiver, beyond 'the packet is here'?",
      options: [
        "Its height estimates signal strength, its position between samples estimates fractional timing offset, and the phase of a complex correlation gives carrier phase",
        "Nothing further: detection is a binary decision, and everything else the receiver needs has to be recovered by separate estimators downstream",
        "The impulse response of the channel, since correlating a known sequence against what came back is precisely how a channel sounder measures it",
        "The data rate, because the width of the peak is set by the chip period and so reveals the rate at which the symbols that follow will arrive",
      ],
      correct: 0,
      explain:
        "The correlation peak carries more than presence: its height scales with the received signal's amplitude, so it estimates signal strength; interpolating between the samples either side of the peak locates the true instant to a fraction of a sample, giving timing offset; and with a complex correlation the phase of the peak gives the carrier phase. Channel sounding uses the same idea with a longer sequence, but that is a different measurement from a single peak.",
    },
    {
      q: "In the LMS update w[k] += mu\u00b7e[n]\u00b7x[n\u2212k], why is the input sample in the product?",
      options: [
        "So each coefficient moves in proportion to how much it contributed to the error — a tap fed a large sample is corrected a lot, one fed nothing is left alone",
        "To normalise the step size against the input level, so that the same mu gives the same convergence rate whatever the amplitude of the signal",
        "To keep the coefficients bounded, since multiplying by the input stops the update growing without limit when the error stays large for many samples",
        "It is a convention inherited from the derivation and has no functional significance; dropping it changes the convergence rate but not the result",
      ],
      correct: 0,
      explain:
        "The update is the gradient of the squared error with respect to each coefficient: e[n] times the sample that coefficient multiplied, x[n−k]. A tap that saw a large sample contributed a lot to the error and is corrected strongly; a tap that saw zero had no part in it and is left unchanged. Dropping x would move every coefficient by the same amount regardless of its effect. Normalising by input power is a different variant (NLMS) that divides by the power rather than multiplying by x.",
    },
    {
      q: "What bounds the LMS step size mu, and why is that awkward?",
      options: [
        "The filter length on its own, which makes it a design-time constant: once N is fixed, the largest safe step size is fixed with it",
        "The coefficient word length, since an update smaller than an LSB is lost and one larger than the format can hold wraps the coefficient",
        "Roughly 2/(N \u00b7 input power) — it depends on the SIGNAL, so a design that is stable on a quiet input can diverge on a loud one",
        "Nothing bounds it in practice: a larger step always converges faster, and the only cost is a noisier coefficient set once it has settled",
      ],
      correct: 2,
      explain:
        "LMS converges only if mu is below roughly 2 / (N × input power), so the safe step size depends on how loud the input is. A design tuned for a quiet input can become unstable and diverge when the signal level rises, which is why normalised LMS divides mu by a running estimate of input power. A larger step converges faster only up to that limit; beyond it, the filter blows up.",
    },
    {
      q: "A fixed-point LMS filter stops improving and its coefficients stop moving. What's the likely cause?",
      options: [
        "The step size is too large, and the coefficients are oscillating between two values fast enough that the average looks stationary when sampled",
        "The error signal has saturated, so its sign no longer changes and the update pushes the coefficients steadily against the end of their range",
        "It has genuinely converged: a coefficient set that has stopped moving is the definition of convergence, and the residual error is the best achievable",
        "The update mu\u00b7e\u00b7x has rounded to zero, so the filter stopped adapting and sits wherever it happened to be — it looks converged and is dead",
      ],
      correct: 3,
      explain:
        "Fixes: more fractional bits on the coefficients than the datapath, accumulate the update at full width, and add leakage so an unexcited tap decays rather than drifting.",
    },
    {
      q: "What does sign-sign LMS trade away, and what does it buy?",
      options: [
        "It converges appreciably faster than plain LMS, at the cost of storing a second copy of the coefficient set for the sign estimates to accumulate into",
        "It gives up nothing worth having: the sign carries the direction of the update, and the magnitude only affects how fast the same point is reached",
        "It replaces both e and x with their signs, so the update becomes an increment or decrement and the multiplier disappears — at the cost of slower convergence",
        "It applies only to real-valued signals, since the sign of a complex quantity is not defined, so a complex adaptive filter cannot use the shortcut",
      ],
      correct: 2,
      explain:
        "Sign-sign LMS replaces both e[n] and x[n−k] with their signs, so each update is just +mu or −mu, an increment or a decrement, and the multiplier in the update disappears. The price is that the update ignores how large the error is, so it converges more slowly and settles with more jitter. It does not converge faster or need a second coefficient set.",
    },
    {
      q: "What do equalisation, echo cancellation and noise cancellation have in common?",
      options: [
        "All three are performed in the frequency domain, because the adaptation converges far faster when each bin can be corrected independently of the others",
        "All three need a matched filter ahead of them, to maximise the SNR of the reference signal before the adaptive stage tries to track it",
        "All three require a training sequence agreed in advance, since an adaptive filter cannot converge without a known reference to measure its error against",
        "Something you know, something you want, and a filter that closes the gap — which also makes an adaptive filter a control loop, with the stability questions that implies",
      ],
      correct: 3,
      explain:
        "Each has a reference you know (the transmitted signal, the far-end voice, the noise pick-up), a signal you want (the received data, the near-end voice, the clean signal) and an adaptive filter that drives the difference towards zero. Because that filter changes in response to its own error, it is a feedback control loop, and like any loop it can be too slow or unstable. None of them needs to work in the frequency domain, and only some need a training sequence.",
    },
  ],
};

export default M21;
