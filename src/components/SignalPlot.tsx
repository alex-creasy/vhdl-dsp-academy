/* ============================================================
   SignalPlot.tsx — a bus, plotted as numbers.

   A hex hexagon tells you the bit pattern. For anything in the DSP half
   of the course that's the wrong view: you want to see whether the
   filter output is a sine, whether it clips, whether it drifts. Same
   VCD data, decoded through a Q format and drawn as a line.

   The Q format has to be chosen, not guessed. The bits don't say where
   the binary point is, and picking wrong silently rescales the whole
   plot — so the controls are visible and the current interpretation is
   always stated.
   ============================================================ */

import { useMemo, useState } from "preact/hooks";
import type { VcdSignal } from "~/lib/vcd";
import { formatTime } from "~/lib/vcd";
import { Q, decode, resolution, maxValue, minValue, type QFormat } from "~/lib/fixed";

interface Props {
  sig: VcdSignal;
  timescale: { magnitude: number; unit: string };
  end: number;
}

const W = 900;
const H = 220;
const L = 62;
const R = 12;
const T = 12;
const B = 28;

export default function SignalPlot({ sig, timescale, end }: Props) {
  const [fracBits, setFracBits] = useState(Math.max(0, sig.width - 1));
  const [signed, setSigned] = useState(true);

  const q: QFormat = Q(sig.width, fracBits, signed);

  const pts = useMemo(() => {
    return sig.changes.map(([t, bits]) => ({ t, v: decode(bits, q) }));
  }, [sig, fracBits, signed]);

  const known = pts.filter((p) => p.v !== null) as { t: number; v: number }[];
  const unknown = pts.length - known.length;

  // Scale to the format's full range rather than the data's own range:
  // seeing that a signal only uses a third of its word is information,
  // and auto-scaling would hide it. Fall back to the data if the format
  // range is degenerate.
  const hiFmt = maxValue(q);
  const loFmt = minValue(q);
  const useFmt = hiFmt > loFmt;
  const hi = useFmt ? hiFmt : Math.max(...known.map((p) => p.v), 1);
  const lo = useFmt ? loFmt : Math.min(...known.map((p) => p.v), 0);

  const x = (t: number) => L + (t / (end || 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);

  // Sample-and-hold: a VCD records changes, so the value persists until
  // the next one. Drawing straight lines between changes would imply a
  // slew the hardware never had.
  let d = "";
  known.forEach((p, i) => {
    const nx = i + 1 < known.length ? known[i + 1]!.t : end;
    d += `${i === 0 ? "M" : "L"}${x(p.t)},${y(p.v)} L${x(nx)},${y(p.v)} `;
  });

  const zeroY = lo <= 0 && hi >= 0 ? y(0) : null;

  return (
    <div class="sigplot">
      <div class="sigplot-controls">
        <label>
          Q{sig.width - fracBits - (signed ? 1 : 0)}.{fracBits}
          <input
            type="range"
            min={0}
            max={Math.max(0, sig.width - 1)}
            value={fracBits}
            onInput={(e) => setFracBits(Number((e.target as HTMLInputElement).value))}
          />
        </label>
        <label class="sigplot-check">
          <input
            type="checkbox"
            checked={signed}
            onChange={() => setSigned(!signed)}
          />
          signed
        </label>
        <span class="sigplot-meta">
          range {lo.toFixed(3)} … {hi.toFixed(3)} · step {resolution(q).toExponential(2)}
          {unknown > 0 && ` · ${unknown} unknown sample${unknown === 1 ? "" : "s"} skipped`}
        </span>
      </div>

      <svg class="sigplot-svg" viewBox={`0 0 ${W} ${H}`}>
        {/* frame */}
        <line class="sigplot-axis" x1={L} y1={T} x2={L} y2={H - B} />
        <line class="sigplot-axis" x1={L} y1={H - B} x2={W - R} y2={H - B} />
        {zeroY !== null && (
          <line class="sigplot-zero" x1={L} y1={zeroY} x2={W - R} y2={zeroY} />
        )}

        {/* y labels: top, zero, bottom */}
        <text class="sigplot-tick" x={L - 6} y={T + 4} text-anchor="end">
          {hi.toFixed(2)}
        </text>
        {zeroY !== null && (
          <text class="sigplot-tick" x={L - 6} y={zeroY + 3} text-anchor="end">
            0
          </text>
        )}
        <text class="sigplot-tick" x={L - 6} y={H - B} text-anchor="end">
          {lo.toFixed(2)}
        </text>

        {/* x labels */}
        <text class="sigplot-tick" x={L} y={H - B + 14} text-anchor="start">
          0
        </text>
        <text class="sigplot-tick" x={W - R} y={H - B + 14} text-anchor="end">
          {formatTime(end, timescale)}
        </text>

        {known.length > 0 ? (
          <path class="sigplot-line" d={d} />
        ) : (
          <text class="sigplot-tick" x={W / 2} y={H / 2} text-anchor="middle">
            no numeric samples — every value was x or z
          </text>
        )}
      </svg>
    </div>
  );
}
