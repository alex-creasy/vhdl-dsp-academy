/* ============================================================
   WaveformViewer.tsx — waveforms, in the app.

   The point of this component is that looking at six signals should not
   require launching a 1.5 GB IDE. It also means a real simulation trace
   is drawn in the same visual language as the teaching diagrams in
   visuals.js -- so the CDC waveform you *measure* looks like the CDC
   waveform you were *taught*, which the vendor viewer can never do.

   Deliberately not a Vivado replacement. Dozens of signals, deep
   hierarchy, cursors and measurements are what "Open in Vivado" is for.
   ============================================================ */

import type { JSX } from "preact";
import { useMemo, useState } from "preact/hooks";
import {
  parseVcd, valueAt, formatTime, formatValue, displayEnd, hasNoTransitions,
  type VcdSignal,
} from "~/lib/vcd";
import SignalPlot from "./SignalPlot";

interface Props {
  text: string;
  /** Signals shown before the user picks; the rest are opt-in. */
  initialCount?: number;
}

const ROW_H = 30;
const LABEL_W = 150;
const PAD = 10;

export default function WaveformViewer({ text, initialCount = 12 }: Props) {
  const vcd = useMemo(() => parseVcd(text), [text]);

  const [hidden, setHidden] = useState<Set<string>>(() => {
    // Hide the overflow rather than the first N, so a small design shows
    // everything and a large one doesn't render 400 rows on arrival.
    const extra = vcd.signals.slice(initialCount).map((s) => s.id);
    return new Set(extra);
  });
  const [cursor, setCursor] = useState<number | null>(null);
  // Buses the reader has asked to see as numbers rather than hex. Opt-in
  // per signal: most buses are control/state where hex is the right view,
  // and only the DSP data paths want a plot.
  const [plotted, setPlotted] = useState<Set<string>>(new Set());

  const shown = vcd.signals.filter((s) => !hidden.has(s.id));
  // Not vcd.endTime: that is the last CHANGE, so the final value of every
  // signal would be a zero-width sliver. See displayEnd().
  const end = useMemo(() => displayEnd(vcd), [vcd]);
  // Only multi-bit signals carry a number worth plotting.
  const buses = useMemo(() => vcd.signals.filter((s) => s.width > 1), [vcd]);
  const width = 900;
  const plotW = width - LABEL_W - PAD * 2;
  const height = shown.length * ROW_H + 34;

  const x = (t: number) => LABEL_W + (t / end) * plotW;
  const tOf = (px: number) => Math.max(0, Math.min(end, ((px - LABEL_W) / plotW) * end));

  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (vcd.signals.length === 0) {
    return <div class="viz-error">No signals found in this VCD.</div>;
  }

  // Nothing ever changed. Almost always a testbench that failed its first
  // assertion and stopped. Say that, rather than drawing a flat diagram
  // over an invented time range — which reads as "these signals are
  // constant" when the truth is "the simulation never got going".
  if (hasNoTransitions(vcd)) {
    return (
      <div class="wave-viewer">
        <div class="wave-toolbar">
          <span class="wave-meta">{vcd.signals.length} signals · no time elapsed</span>
        </div>
        <div class="wave-empty">
          <p>
            The simulation stopped at time 0, so there is no waveform to draw.
            That usually means the testbench failed its very first check and
            halted — look at the transcript below for the failing assertion.
          </p>
          <p class="wave-empty-sub">Signal values at time 0:</p>
          <table class="wave-t0">
            <tbody>
              {vcd.signals.map((s) => (
                <tr key={s.id}>
                  <th title={s.path}>
                    {s.name}
                    {s.range ?? ""}
                  </th>
                  <td>{formatValue(valueAt(s, 0) ?? "?", s.width)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div class="wave-viewer">
      <div class="wave-toolbar">
        <span class="wave-meta">
          {vcd.signals.length} signals · {formatTime(vcd.endTime, vcd.timescale)} ·{" "}
          {vcd.timescale.magnitude}
          {vcd.timescale.unit} resolution
        </span>
        <span class="wave-cursor-readout">
          {cursor === null ? "click to place a cursor" : formatTime(Math.round(cursor), vcd.timescale)}
        </span>
      </div>

      <div class="wave-scroll">
        <svg
          class="wave-svg"
          viewBox={`0 0 ${width} ${height}`}
          onClick={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * width;
            setCursor(px < LABEL_W ? null : tOf(px));
          }}
        >
          <TimeAxis end={end} x={x} ts={vcd.timescale} plotW={plotW} />
          {shown.map((sig, row) => (
            <SignalRow key={sig.id} sig={sig} row={row} end={end} x={x} cursor={cursor} />
          ))}
          {cursor !== null && (
            <line
              class="wave-cursor"
              x1={x(cursor)}
              y1={20}
              x2={x(cursor)}
              y2={height}
            />
          )}
        </svg>
      </div>

      {buses.length > 0 && (
        <div class="wave-plotbar">
          <span class="wave-plotbar-label">Plot as numbers:</span>
          {buses.map((b) => (
            <button
              key={b.id}
              type="button"
              class={`wave-plotpick${plotted.has(b.id) ? " on" : ""}`}
              onClick={() =>
                setPlotted((prev) => {
                  const next = new Set(prev);
                  if (next.has(b.id)) next.delete(b.id);
                  else next.add(b.id);
                  return next;
                })
              }
            >
              {b.name}
            </button>
          ))}
        </div>
      )}

      {vcd.signals
        .filter((s) => plotted.has(s.id))
        .map((s) => (
          <figure class="sigplot-block" key={s.id}>
            <figcaption>
              {s.name}
              {s.range ?? ""} · {s.width}-bit
            </figcaption>
            <SignalPlot sig={s} timescale={vcd.timescale} end={end} />
          </figure>
        ))}

      {vcd.signals.length > shown.length || hidden.size > 0 ? (
        <details class="wave-picker">
          <summary>
            Signals ({shown.length} of {vcd.signals.length} shown)
          </summary>
          <div class="wave-picker-list">
            {vcd.signals.map((s) => (
              <label key={s.id}>
                <input
                  type="checkbox"
                  checked={!hidden.has(s.id)}
                  onChange={() => toggle(s.id)}
                />
                <span title={s.path}>{s.name}</span>
                {s.range && <em>{s.range}</em>}
              </label>
            ))}
          </div>
        </details>
      ) : null}

      {vcd.warnings.length > 0 && (
        <details class="wave-warnings">
          <summary>{vcd.warnings.length} parser warning(s)</summary>
          <ul>
            {vcd.warnings.slice(0, 20).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- axis */

function TimeAxis({
  end, x, ts, plotW,
}: {
  end: number;
  x: (t: number) => number;
  ts: { magnitude: number; unit: string };
  plotW: number;
}) {
  // Aim for ~8 ticks on a round-ish interval.
  const raw = end / 8;
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? mag * 10;
  // Multiply rather than accumulate: repeated += of a fractional step
  // drifts, which is how 0.6000000000000001 ps reached the axis.
  const ticks: number[] = [];
  for (let i = 0; i * step <= end; i++) ticks.push(i * step);

  return (
    <g class="wave-axis">
      <line x1={LABEL_W} y1={20} x2={LABEL_W + plotW} y2={20} />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} y1={14} x2={x(t)} y2={20} />
          <text x={x(t)} y={11} text-anchor="middle">
            {formatTime(t, ts)}
          </text>
        </g>
      ))}
    </g>
  );
}

/* ------------------------------------------------------------- one row */

function SignalRow({
  sig, row, end, x, cursor,
}: {
  sig: VcdSignal;
  row: number;
  end: number;
  x: (t: number) => number;
  cursor: number | null;
}) {
  const top = 28 + row * ROW_H;
  const hi = top + 4;
  const lo = top + ROW_H - 10;
  const mid = (hi + lo) / 2;
  const scalar = sig.width === 1;
  const at = cursor === null ? undefined : valueAt(sig, cursor);

  const segs: JSX.Element[] = [];

  for (let i = 0; i < sig.changes.length; i++) {
    const [t, v] = sig.changes[i]!;
    const tNext = i + 1 < sig.changes.length ? sig.changes[i + 1]![0] : end;
    if (tNext <= t) continue;
    const x1 = x(t);
    const x2 = x(tNext);

    if (scalar) {
      const y = v === "1" ? hi : v === "0" ? lo : mid;
      const cls = v === "x" || v === "u" ? "wave-x" : v === "z" ? "wave-z" : "wave-bit";
      segs.push(<line key={`h${i}`} class={cls} x1={x1} y1={y} x2={x2} y2={y} />);
      // vertical edge into this level
      if (i > 0) {
        const prev = sig.changes[i - 1]![1];
        const yPrev = prev === "1" ? hi : prev === "0" ? lo : mid;
        if (yPrev !== y) {
          segs.push(<line key={`v${i}`} class={cls} x1={x1} y1={yPrev} x2={x1} y2={y} />);
        }
      }
    } else {
      // Bus: a hexagon per stable value, with the value written inside
      // when there's room for it.
      const bevel = Math.min(5, (x2 - x1) / 2);
      const unknown = /[xzu]/i.test(v);
      segs.push(
        <polygon
          key={`b${i}`}
          class={unknown ? "wave-bus-x" : "wave-bus"}
          points={[
            `${x1},${mid}`,
            `${x1 + bevel},${hi}`,
            `${x2 - bevel},${hi}`,
            `${x2},${mid}`,
            `${x2 - bevel},${lo}`,
            `${x1 + bevel},${lo}`,
          ].join(" ")}
        />,
      );
      if (x2 - x1 > 34) {
        segs.push(
          <text key={`t${i}`} class="wave-busval" x={(x1 + x2) / 2} y={mid + 3.5}
                text-anchor="middle">
            {formatValue(v, sig.width)}
          </text>,
        );
      }
    }
  }

  return (
    <g class="wave-row">
      <text class="wave-name" x={LABEL_W - 8} y={mid + 3.5} text-anchor="end">
        {sig.name}
        {sig.range ?? ""}
      </text>
      {at !== undefined && (
        <text class="wave-atcursor" x={LABEL_W - 8} y={mid + 14} text-anchor="end">
          {formatValue(at, sig.width)}
        </text>
      )}
      {segs}
    </g>
  );
}
