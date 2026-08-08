/* ============================================================
   Sidebar.tsx — the syllabus, drawn as a timing diagram.

   Each module is a "lane" whose level encodes progress: low = not
   started/roadmap, mid = in progress, high = complete. Keeping the
   navigation in the same visual language as the course content is the
   nicest idea in the v1 app and is carried over unchanged.
   ============================================================ */

import type { Module } from "~/schema";
import type { ProgressMap } from "~/lib/progress";
import { moduleState, type LaneState } from "~/lib/progress";
import { modulesByGroup, sequenceOf } from "~/content";

interface Props {
  progress: ProgressMap;
  /** Empty when a non-module view is showing. */
  currentId: string;
  onSelect: (id: string) => void;
  builtCount: number;
  completeCount: number;
  view: "module" | "glossary" | "review";
  onSelectView: (v: "glossary" | "review") => void;
  /** Modules with an attempted-but-not-passed quiz. */
  weakCount: number;
}

/** Vertical position of the lane trace for each state. */
const LEVEL: Record<LaneState, number> = {
  low: 15,
  "progress-available": 15,
  progress: 9,
  high: 4,
};

function LaneTrace({ state }: { state: LaneState }) {
  const y = LEVEL[state];
  // Rising edge into the level, hold, then hold out — a one-bit waveform.
  const d = `M0,15 L8,15 L12,${y} L40,${y}`;
  return (
    <svg class={`lane-wave lane-${state}`} viewBox="0 0 44 20" aria-hidden="true">
      <path d={d} fill="none" strokeWidth="2" />
    </svg>
  );
}

export default function Sidebar({
  progress,
  currentId,
  onSelect,
  builtCount,
  completeCount,
  view,
  onSelectView,
  weakCount,
}: Props) {
  return (
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 40 24" class="brand-wave">
            <polyline points="0,18 6,18 6,6 14,6 14,18 22,18 22,6 30,6 30,18 40,18" />
          </svg>
        </div>
        <div class="brand-text">
          <div class="brand-title">WAVEFORM</div>
          <div class="brand-sub">VHDL &amp; DSP Academy</div>
        </div>
      </div>

      <div class="clock-status">
        <span class="clock-label">COURSE_CLOCK</span>
        <span class="clock-value">
          {completeCount} / {builtCount} MODULES HIGH
        </span>
      </div>

      <nav class="lanes">
        {modulesByGroup().map(([group, mods]) => (
          <div class="lane-group" key={group}>
            <div class="lane-group-title">{group}</div>
            {mods.map((m: Module) => {
              const state = moduleState(progress, m);
              const active = m.id === currentId;
              const built = m.state === "built";
              return (
                <button
                  key={m.id}
                  type="button"
                  class={`lane${active ? " active" : ""}${built ? "" : " lane-todo"}`}
                  onClick={() => onSelect(m.id)}
                  disabled={!built}
                  title={
                    built
                      ? `${m.title} — ${m.id.toUpperCase()} on disk`
                      : `${m.title} — not migrated yet`
                  }
                >
                  <span class="lane-seq">{sequenceOf(m.id)}</span>
                  <LaneTrace state={state} />
                  <span class="lane-title">{m.title}</span>
                  <span class="lane-id">{m.id.toUpperCase()}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div class="nav-tools">
        <button
          class={`nav-tool-btn${view === "review" ? " active" : ""}`}
          type="button"
          onClick={() => onSelectView("review")}
        >
          <span class="nav-tool-icon">&#8635;</span> Review Weak Spots
          {weakCount > 0 && <span class="nav-tool-badge">{weakCount}</span>}
        </button>
        <button
          class={`nav-tool-btn${view === "glossary" ? " active" : ""}`}
          type="button"
          onClick={() => onSelectView("glossary")}
        >
          <span class="nav-tool-icon">&#9678;</span> Glossary
        </button>
      </div>

      <div class="sidebar-footer">
        <div class="target-chip">
          <span class="chip-dot" /> TARGET: Zynq UltraScale+ · sim-only
        </div>
        <div class="std-chip">VHDL-2008</div>
      </div>
    </aside>
  );
}
