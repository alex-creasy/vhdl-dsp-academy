/* ============================================================
   Module 20 — Multirate: Polyphase, Half-Band and Resampling

   M13 changed sample rate with a CIC, which is multiplier-free and has
   a response you cannot choose. This is the other half: an ordinary
   FIR, arranged so it doesn't compute results it throws away.

   The coefficients are M19's, and that is not decoration — the filter
   designed there turns out to be half-band, which is exactly what a
   decimate-by-2 wants.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M20: ModuleInput = {
  id: "m20",
  index: 20,
  group: "DSP CORE",
  title: "Multirate: Polyphase, Half-Band & Resampling",
  tagline:
    "A decimating filter computes results it immediately discards. Rearranging the same arithmetic so it doesn't is one of the largest free wins in DSP.",

  theory: [
    { kind: "heading", level: 2, text: "20.1 — The waste, stated plainly" },
    {
      kind: "prose",
      html: `<p>Decimating by <code>M</code> means: filter to prevent aliasing, then keep one sample in
      <code>M</code>. Written that way, the filter computes <code>M</code> outputs for every one that survives.
      At <code>M = 2</code> with a 9-tap filter that is nine multiplies per input sample and eighteen per output
      sample you actually keep.</p>
      <p>Half the arithmetic is discarded the instant it is produced. Not approximately half — exactly half, every
      time, forever.</p>
      <p>Interpolation has the mirror-image problem. Upsampling by <code>L</code> means inserting <code>L-1</code>
      zeros between samples and filtering, so the filter spends most of its time multiplying coefficients by
      zeros it inserted itself.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The Noble identities",
      html: `<p>The formal statement of what to do about it, and it is two lines:</p>
      <ul>
        <li>Filtering with <code>H(z^M)</code> then decimating by <code>M</code> is the same as decimating first,
        then filtering with <code>H(z)</code>.</li>
        <li>Upsampling by <code>L</code> then filtering with <code>H(z^L)</code> is the same as filtering with
        <code>H(z)</code> first, then upsampling.</li>
      </ul>
      <p style="margin-bottom:0">In words: <strong>a rate change can be moved to the cheap side of a filter</strong>,
      provided the filter is written in terms of <code>z^M</code>. Polyphase decomposition is what rewrites an
      arbitrary filter into that form.</p>`,
    },
    { kind: "heading", level: 2, text: "20.2 — Polyphase decomposition, derived" },
    {
      kind: "prose",
      html: `<p>Take a decimate-by-2. The surviving outputs are</p>
      <p style="text-align:center;font-family:var(--font-mono)">y[m] = &Sigma;<sub>k</sub> h[k]&middot;x[2m &minus; k]</p>
      <p>and split the sum by the parity of <code>k</code>:</p>
      <p style="text-align:center;font-family:var(--font-mono)">
        y[m] = &Sigma;<sub>j</sub> h[2j]&middot;x[2m&minus;2j]
             + &Sigma;<sub>j</sub> h[2j+1]&middot;x[2m&minus;2j&minus;1]
      </p>
      <p>Look at what each sum touches. The first uses only even-numbered input samples with even-numbered
      coefficients; the second only odd with odd. They are two independent filters, each with half the taps, each
      seeing one sample every two clocks.</p>
      <p>That is the whole idea. No approximation, no cleverness — the same multiplies, grouped so that none of
      them is wasted, and each group running at the output rate rather than the input rate.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The alignment is where this goes wrong",
      html: `<p>The two branches must be fed the right samples relative to each other. Output <code>y[2m]</code>
      pairs even coefficients with <code>x[2m&minus;2j]</code> and odd coefficients with
      <code>x[2m&minus;2j&minus;1]</code> — so the odd samples it needs are the ones that arrived <em>before</em>
      the current even one, not after.</p>
      <p style="margin-bottom:0">Get that backwards and the output is smooth, roughly the right size, and a
      different filter. I made exactly this mistake writing this module's reference solution; it only surfaced when
      checked against a full-rate implementation over random data. Every property you would think to eyeball still
      held.</p>`,
    },
    { kind: "heading", level: 2, text: "20.3 — Half-band filters, and a coincidence that isn't one" },
    {
      kind: "viz",
      viz: "decimationAlias",
      config: { f: 0.35 },
      title: "INTERACTIVE — WHY THE FILTER IS NOT OPTIONAL",
      caption:
        "Drop the filter and decimation stops being a rate change and becomes a lie. " +
        "Push the input above fs/4 with the filter off and watch the kept samples trace " +
        "out a DIFFERENT, lower frequency \u2014 one that no later stage can distinguish " +
        "from a signal that was genuinely there. Switch the half-band filter on and that " +
        "same input is removed instead: the signal is gone, which is the honest outcome, " +
        "because it cannot be represented at half the rate. Below fs/4 the filter barely " +
        "matters, which is exactly why skipping it seems to work right up until it doesn't.",
    },
    {
      kind: "prose",
      html: `<p>A <strong>half-band</strong> filter has its cutoff at exactly <code>fs/4</code>, and a remarkable
      consequence: <em>every even-indexed coefficient is zero except the centre one</em>. Roughly half the taps are
      free.</p>
      <p>Look at what Module 19's filter split into:</p>`,
    },
    {
      kind: "code",
      name: "the polyphase split of M19's coefficients",
      lang: "text",
      source: `h    =  0, -743,   0, 8978, 16298, 8978,   0, -743,  0

even =  0,    0,  16298,   0,    0        <- one non-zero tap
odd  = -743, 8978, 8978, -743`,
    },
    {
      kind: "prose",
      html: `<p>The even branch is a single scaled delay. Five multiplies per output at half rate, against eighteen
      for the naive version — a factor of seven, from noticing something about the arithmetic rather than from any
      cleverness in the hardware.</p>
      <p>And this is not luck. Module 19 asked for a cutoff at <code>fs/4</code> because that is where an
      anti-alias filter for a decimate-by-2 belongs — and a windowed sinc at <code>fs/4</code> has its nulls
      landing exactly on the even taps. The design decision and the structural saving are the same decision.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Which is why big rate changes are done in stages",
      html: `<p>Decimating by 8 in one step needs a filter with a transition width of <code>fs/16</code>, which by
      Module 19's Kaiser estimate is a lot of taps, all running at the full input rate.</p>
      <p>Three cascaded half-band decimate-by-2 stages do the same job. Each has a gentle transition, each is
      half-band so half its taps are zero, and each stage after the first runs at a lower rate than the one before
      — so the last stage is nearly free.</p>
      <p style="margin-bottom:0">The usual arrangement in a radio receiver is a CIC (Module 13) for the big
      multiplier-free rate reduction, followed by one or two half-band FIRs to clean up the response and correct
      the CIC's passband droop. That cascade is most of a receiver's front end.</p>`,
    },
    { kind: "heading", level: 2, text: "20.4 — Interpolation, which is the same thing backwards" },
    {
      kind: "prose",
      html: `<p>To upsample by <code>L</code>: insert <code>L-1</code> zeros between samples, then lowpass to
      remove the images the insertion created. Done naively, the filter is multiplying by those zeros
      <code>(L-1)/L</code> of the time.</p>
      <p>Polyphase again: each of the <code>L</code> sub-filters produces one output <em>phase</em>, and every one
      of them runs at the low input rate. No coefficient is ever multiplied by an inserted zero, because the zeros
      are never actually inserted — they were only ever a way of describing the output rate.</p>
      <p>The gain needs care, though: inserting zeros divides the average signal power by <code>L</code>, so the
      interpolation filter usually carries a gain of <code>L</code> to compensate. A design that forgets loses
      <code>20&middot;log10(L)</code> dB and looks like an attenuator.</p>`,
    },
    { kind: "heading", level: 2, text: "20.5 — Rational and arbitrary resampling" },
    {
      kind: "prose",
      html: `<p>Changing rate by <code>L/M</code> — 48 kHz to 44.1 kHz is 147/160 — is interpolate by
      <code>L</code>, then decimate by <code>M</code>, with a single filter in the middle doing both jobs (its
      cutoff is the lower of the two Nyquist limits). Polyphase makes it affordable; done naively it would run at
      <code>L</code> times the input rate.</p>
      <p>When the ratio is not rational, or changes as you go — resampling to a recovered clock in a receiver,
      say — you need an output between two input samples, at a fractional delay that varies. A
      <strong>Farrow</strong> structure computes that: a small set of fixed sub-filters whose outputs are combined
      by a polynomial in the fractional delay, so the delay becomes a runtime input rather than a design-time
      constant.</p>
      <p>That is the standard timing-recovery mechanism in every digital receiver, and it is worth knowing exists
      even if you never build one.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Take the coursework's decimator and cascade two of them for a decimate-by-4. Count the multiplies
      per output sample and compare against a single-stage decimate-by-4 designed with Module 19's Kaiser
      estimate for the same stopband.</p>
      <p style="margin-bottom:0">Then feed the cascade a tone just above <code>fs/4</code> and watch it alias
      down — the reason the anti-alias filter has to be right before the rate changes, not after.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "The example is the coursework's other half" },
    {
      kind: "prose",
      html: `<p>There is no separate worked design. The interesting object is the polyphase split itself, and
      Module 19's filter provides it — the coefficients you derived there, regrouped by parity, are exactly what
      the coursework builds.</p>
      <p>What is worth doing before writing any code is the derivation in section 20.2, on paper, for the specific
      nine taps. Write out <code>y[0]</code> as nine terms, circle the ones with even <code>k</code>, and see the
      two branches fall out.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Bit-identical, not approximately equal",
      html: `<p>A polyphase decimator produces <em>exactly</em> the same numbers as filtering at the full rate and
      discarding every second output — same rounding, same everything. It was checked that way over forty random
      samples before this module was written.</p>
      <p style="margin-bottom:0">Which makes it an unusually satisfying optimisation: seven times less arithmetic
      and nothing given up at all. Most of this course's trades cost something.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — a polyphase decimate-by-2" },
    {
      kind: "prose",
      html: `<p>Split Module 19's filter by index parity and build the two branches. One sample per clock in, one
      output per two clocks out, and five multiplies per output instead of eighteen.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>Demultiplex the input: even-numbered samples into the <code>E</code> delay line, odd into
        <code>O</code>, with a phase bit alternating every clock.</li>
        <li>Sum the two branches — <code>E</code> against its line, <code>O</code> against its — and produce a
        result on the phase where a full pair has arrived.</li>
        <li>Round, rescale, and raise <code>y_valid</code> for exactly one clock in two.</li>
      </ol>
      <p>Use variables rather than the delay-line signals when computing, for the same reason as Module 7's FIFO
      count: the result must include the sample arriving on this edge.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/20-multirate/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/20-multirate/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/20-multirate/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m20", label: "Simulate your coursework attempt" },
    {
      kind: "callout",
      tone: "warn",
      label: "Two impulses, because there are two branches",
      html: `<p>The testbench sends an impulse on an even input index and again on an odd one, so each branch is
      excited alone. The even one should produce a single non-zero output — the half-band property, visible. The
      odd one should produce the four remaining coefficients.</p>
      <p>Getting the branches swapped, or the alignment between them wrong, passes neither. Getting only one wrong
      passes one and fails the other, which tells you which half to look at.</p>
      <p style="margin-bottom:0">It also resets before each test rather than flushing with zeros — because the
      phase after a run depends on how many clocks it took, so "wait a while" does not return the design to a
      known phase. The version that flushed silently ran the even test twice and passed both.</p>`,
    },
    {
      kind: "checklist",
      items: [
        { id: "waste", label: "I can say exactly how much arithmetic a naive decimator throws away, and why" },
        { id: "derive", label: "I derived the polyphase split from the convolution sum myself" },
        { id: "noble", label: "I can state the Noble identities and what they let you move" },
        { id: "align", label: "I understand which odd samples pair with which even one, and what a misalignment looks like" },
        { id: "halfband", label: "I can explain why a half-band filter has zero even taps, and why M19's design is one" },
        { id: "stages", label: "I know why a big rate change is done as cascaded stages rather than in one step" },
        { id: "interp", label: "I can explain interpolation's mirror-image saving, and where the gain of L comes from" },
        { id: "farrow", label: "I know what a Farrow structure is for" },
        { id: "works", label: "My decimator passes all four checks, including both single-branch impulses" },
      ],
    },
    {
      kind: "solution",
      html: `<p>The comment above the accumulate explains why the result is computed on the even phase and not the
      odd one — which is the bug I wrote first, and the one the full-rate cross-check caught.</p>`,
      files: ["modules/20-multirate/solutions/coursework_solution.vhd"],
    },
  ],

  quiz: [
    {
      q: "How much arithmetic does a naive decimate-by-M FIR waste?",
      options: [
        "It depends on the coefficients: taps that are zero cost nothing, so a filter with many zeros wastes far less than one with none",
        "None: the filter has to run at the input rate in any case, so every multiply it performs contributes to an output that is genuinely needed",
        "Half of it, whatever M is, because the decimator throws away the second half of every pair of outputs regardless of how far the rate drops",
        "Exactly (M\u22121)/M of it: the filter computes M outputs for every one that is kept, and the rest are discarded the instant they are produced",
      ],
      correct: 3,
      explain:
        "A decimate-by-M filter followed by throwing away M−1 of every M outputs computes M outputs for each one it keeps, so (M−1)/M of the multiplies feed discarded values: 7/8 of the work for M = 8. Polyphase decomposition avoids computing them at all. Zero taps are a separate saving, and the waste is not a fixed half.",
    },
    {
      q: "What do the Noble identities let you do?",
      options: [
        "Guarantee linear phase across a rate change, which a decimator would otherwise lose because its output samples are not evenly spaced in the input",
        "Convert an FIR filter into an equivalent IIR one, whose feedback achieves the same response with far fewer multiplies per output sample",
        "Move a rate change to the cheap side of a filter, provided the filter is expressed in terms of z^M — which is what polyphase decomposition arranges",
        "Reduce the number of coefficients a filter needs, by showing that taps related by the rate-change factor can be combined into a single term",
      ],
      correct: 2,
      explain:
        "A Noble identity says that a filter H(z^M) followed by decimation by M equals decimation by M followed by H(z), and similarly for interpolation. That lets the rate change move to the side where the filter runs at the lower rate. Most filters are not of the form H(z^M), which is why polyphase decomposition first rewrites the filter as a sum of such pieces. The identities do not turn a FIR into an IIR or reduce the number of coefficients.",
    },
    {
      q: "Polyphase decomposition splits a filter by:",
      options: [
        "The parity of the coefficient index — even coefficients meet even samples, odd meet odd, and the two sums are independent filters at the output rate",
        "Frequency band, each branch covering a portion of the spectrum so that the branches can be decimated independently without aliasing",
        "Coefficient magnitude, putting the large taps in one branch and the small ones in another so the branches can carry different word lengths",
        "Cutting the coefficient list in half at the centre tap, which works because a linear-phase filter's two halves are mirror images of each other",
      ],
      correct: 0,
      explain:
        "For decimation by 2, the even-indexed coefficients only ever multiply samples of one parity and the odd-indexed ones samples of the other, at each kept output. Splitting by coefficient index parity therefore gives two independent short filters, each fed every other input sample and running at the output rate; in general the split is by index mod M, giving M branches. It is not a split by frequency band or by magnitude.",
    },
    {
      q: "You build a polyphase decimator and pair each even coefficient with an odd sample from the wrong side. What do you see?",
      options: [
        "A smooth, plausible, roughly right-sized output that is a DIFFERENT filter — it passes everything you would think to eyeball and fails only against a reference",
        "An unstable output that grows without bound, because the mis-paired terms no longer cancel and the effective coefficient sum exceeds unity",
        "Obvious garbage: the branches are summed at the output rate, so a mis-pairing puts unrelated samples together and the result looks nothing like a filter",
        "The output rate halves a second time, since the mis-paired branch produces a result only on alternate output instants instead of on every one",
      ],
      correct: 0,
      explain:
        "I made exactly this mistake writing the reference solution for this module.",
    },
    {
      q: "What makes a filter half-band, and why does it matter here?",
      options: [
        "Its passband covers half the available spectrum, so it needs only half as many taps as a filter with the same transition width at a lower cutoff",
        "It stores its coefficients at half the datapath width, which is what halves the memory the coefficient set occupies without changing the response",
        "Its cutoff sits exactly at fs/4, which forces every even coefficient to zero except the centre — so the even polyphase branch collapses to one scaled delay",
        "It processes only half the samples, the other half passing through untouched, which is what makes it a natural fit for a decimate-by-two stage",
      ],
      correct: 2,
      explain:
        "A half-band filter has its cutoff at fs/4 with a transition symmetric about it, and that symmetry forces every second coefficient to zero, apart from the centre tap, which is 0.5. In a decimate-by-2 polyphase structure one branch therefore has a single non-zero coefficient and is just a scaled delay, so almost half the multiplies vanish. It is the cutoff position that does this; storing coefficients narrower or skipping samples is unrelated.",
    },
    {
      q: "M19's filter turns out to be half-band. Coincidence?",
      options: [
        "No, because every filter with an odd number of taps is half-band: the symmetry about the centre tap forces the even-indexed coefficients to cancel",
        "No. Its cutoff was specified at fs/4 because that is where a decimate-by-2 anti-alias filter belongs, and a windowed sinc there has nulls on the even taps",
        "Yes, and it would not survive a change of tap count either — the property is an artefact of nine taps rather than of the cutoff frequency",
        "Yes: it fell out of the Hamming window's particular taper, and a different window over the same specification would not have produced the zeros",
      ],
      correct: 1,
      explain:
        "M19's filter had its cutoff at fs/4, because that is where an anti-alias filter for decimate-by-2 belongs: it must stop everything above the new Nyquist frequency of fs/4. A sinc whose cutoff is fs/4 is zero at every second sample away from its centre, and windowing multiplies those zeros by something and keeps them zero. So it is half-band by design of the cutoff, for any window and any odd tap count, not by coincidence.",
    },
    {
      q: "Why is a decimate-by-8 usually built as three cascaded stages?",
      options: [
        "Because polyphase decomposition only works for M=2, so a larger ratio has to be factorised into stages that each halve the rate",
        "To avoid overflow: a single stage would accumulate the full eight-fold gain in one summation, where three stages each add only one bit of growth",
        "Because 8 is not a power of two once the filter's own group delay is included, so the ratio has to be split into factors the addressing can handle",
        "One stage needs a transition of fs/16 and so a great many taps, all at the input rate; three half-band stages have gentle transitions and each runs slower",
      ],
      correct: 3,
      explain:
        "A single decimate-by-8 filter must pass up to just below fs/16 and stop at fs/16, so it needs a very narrow transition, many taps and all of them running at the input rate. Three decimate-by-2 stages each have a gentle transition (the later stages' filters can be loose where the earlier ones will reject), and each stage runs at half the previous rate, so the total arithmetic is far smaller. Polyphase works for any M; it is the transition widths that favour stages.",
    },
    {
      q: "In polyphase interpolation, what happens to the inserted zeros?",
      options: [
        "They are replaced by interpolated estimates before the filter runs, which is what stops the anti-image filter from having to reject them afterwards",
        "They are removed by the anti-image filter, whose stopband covers exactly the images the zero-stuffing created and so cancels them at the output",
        "They are multiplied by their coefficients as usual, but the branches are arranged so the multiplies happen at the lower input rate rather than the output rate",
        "They are never inserted: each sub-filter produces one output phase from the real input samples, so no coefficient is ever multiplied by a zero",
      ],
      correct: 3,
      explain:
        "In a polyphase interpolator the L sub-filters each compute one of the L output phases directly from the real input samples, using only the coefficients that would have met a non-zero sample. The zeros are never inserted, so no multiply is ever spent on a zero, and every multiply runs at the input rate. Removing images is the filter's job in the equivalent zero-stuffed view, but the efficient structure never creates the zeros in the first place.",
    },
    {
      q: "Your interpolate-by-4 output is 12 dB quieter than expected. Why?",
      options: [
        "A rate change halves the amplitude each time it is applied, and interpolating by four applies it twice, which is a factor of four in amplitude",
        "The anti-image filter is too aggressive, its stopband reaching into the passband and removing a portion of the signal along with the images",
        "Once the filter removes the L\u22121 images that zero-stuffing made, 1/L of the amplitude is left, so it needs a gain of L — 20\u00b7log10(4) is about 12 dB",
        "Rounding loss in the polyphase branches: four branches each round their own sum, and four independent roundings cost about 12 dB of headroom",
      ],
      correct: 2,
      explain:
        "Stuffing L−1 zeros between samples keeps the signal's spectrum but adds L−1 images of it, and the signal's energy is shared among all L copies. When the interpolation filter removes the images, what is left has 1/L of the original amplitude, so the filter needs a passband gain of L to restore the level: 20·log10(4) ≈ 12 dB for L = 4. Measured as power, zero-stuffing alone divides it by L (6 dB here); the image filter then removes all but 1/L of what is left, which is where the second 6 dB goes. It is not rounding loss or an over-tight filter, and the loss is a factor of L, not a halving per stage.",
    },
    {
      q: "What is a Farrow structure for?",
      options: [
        "Implementing half-band filters with fewer multipliers, by exploiting the zero coefficients that the fs/4 cutoff puts on every even tap",
        "Resampling by a ratio that is irrational or changes at run time — fixed sub-filters combined by a polynomial in the fractional delay, so the delay is an input",
        "Correcting the passband droop a CIC leaves behind, using a short polynomial whose coefficients are fitted to the inverse of the sinc^N shape",
        "Decimating by a power of two efficiently, by folding the successive halvings into one structure whose coefficients are shared between the stages",
      ],
      correct: 1,
      explain:
        "It's the standard timing-recovery mechanism in every digital receiver.",
    },
    {
      q: "Compared with filtering at the full rate and discarding, a polyphase decimator's output is:",
      options: [
        "Bit-identical — the same multiplies and the same rounding, grouped so that none is wasted. Far less arithmetic and nothing given up in exchange",
        "Slightly better, because the branch sums are shorter and so accumulate fewer rounding errors before the final result is formed",
        "A close approximation: reordering the arithmetic changes where the intermediate sums round, so the two differ by an LSB or so on most samples",
        "Equivalent only for symmetric coefficient sets, where the two polyphase branches are mirror images and the reordering therefore cancels exactly",
      ],
      correct: 0,
      explain:
        "A polyphase decimator performs exactly the multiplies of the full-rate filter that feed the kept outputs, and adds the same products together. With integer (fixed-point) accumulation and a wide enough accumulator, addition order does not change the result, and the rounding happens once at the output in both cases. So the outputs are bit-identical, and nothing is approximated or depends on coefficient symmetry.",
    },
  ],
};

export default M20;
