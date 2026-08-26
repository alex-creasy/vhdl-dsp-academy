/* ============================================================
   Blocks.tsx — renders a Block[] into a panel.

   One switch, exhaustively checked. Adding a block kind to the schema
   without handling it here is a compile error (see the `never` in the
   default branch), which is the main practical benefit of having made
   content typed in the first place.
   ============================================================ */

import type { Block } from "~/schema";
import type { HelperStatus } from "~/lib/api";
import { EXERCISES } from "~/lib/exercises";
import CodeBlock from "./CodeBlock";
import RunPanel from "./RunPanel";
import Viz from "./Viz";
import Checklist from "./Checklist";
import Solution from "./Solution";
import AnalysisPanel from "./AnalysisPanel";
import StimulusPanel from "./StimulusPanel";

interface Props {
  blocks: Block[];
  helper: HelperStatus;
  checks: Record<string, boolean>;
  onToggleCheck: (id: string) => void;
}

export default function Blocks({ blocks, helper, checks, onToggleCheck }: Props) {
  // Which exercise owns each code block?
  //
  // A code block doesn't name an exercise — it names a file — but saving
  // requires an exercise key, because that's what the helper's allowlist
  // is keyed on. Resolve it here by matching the file against each
  // exercise's declared file list. A file that belongs to no exercise
  // simply isn't editable, which is the right default: the helper would
  // refuse the write anyway.
  const ownerOf = (path: string): string | undefined => {
    for (const [key, ex] of Object.entries(EXERCISES)) {
      if (ex.files.some((f) => f === path)) return key;
    }
    return undefined;
  };

  // Key by WHAT the block is, never by where it sits.
  //
  // `key={i}` looks harmless when every tab is read-only, and it is not.
  // Preact reuses the component instance at a given key, so switching
  // from Coursework to Examples handed the CodeBlock at position 3 a
  // different file while it kept its own state -- and CodeBlock's state
  // is the unsaved `draft`. The result: an edited coursework file
  // displayed inside the example's code block, and the same in reverse
  // after discarding. One keystroke away from saving one file's
  // contents over another.
  //
  // An identity key makes the instance belong to the file rather than to
  // the slot, so moving between tabs unmounts it and the draft goes with
  // it. The same applies to RunPanel's transcript and the panels below:
  // all of them hold state that is only meaningful for one exercise.
  const seen = new Map<string, number>();
  const keyFor = (b: Block, i: number): string => {
    const id =
      ("file" in b && b.file) ||
      ("exercise" in b && b.exercise) ||
      ("viz" in b && b.viz) ||
      ("name" in b && b.name) ||
      ("text" in b && b.text) ||
      String(i);
    const base = `${b.kind}:${id}`;
    // Two identical blocks in one array would otherwise collide, which
    // is the failure this is meant to prevent, not cause.
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}#${n}`;
  };

  return (
    <>
      {blocks.map((b, i) => (
        <BlockView
          key={keyFor(b, i)}
          block={b}
          helper={helper}
          checks={checks}
          onToggleCheck={onToggleCheck}
          ownerOf={ownerOf}
        />
      ))}
    </>
  );
}

function BlockView({
  block: b,
  helper,
  checks,
  onToggleCheck,
  ownerOf,
}: { block: Block; ownerOf: (path: string) => string | undefined } &
   Omit<Props, "blocks">) {
  switch (b.kind) {
    case "prose":
      return <div class="prose" dangerouslySetInnerHTML={{ __html: b.html }} />;

    case "heading":
      return b.level === 3 ? <h3>{b.text}</h3> : <h2>{b.text}</h2>;

    case "callout":
      return (
        <div class={`callout callout-${b.tone}`}>
          {b.label && <span class="callout-label">{b.label}</span>}
          <div dangerouslySetInnerHTML={{ __html: b.html }} />
        </div>
      );

    case "code":
      return (
        <CodeBlock
          file={b.file}
          name={b.name}
          source={b.source}
          lang={b.lang}
          caption={b.caption}
          exercise={b.file ? ownerOf(b.file) : undefined}
          canEdit={helper.available && helper.backend !== null}
        />
      );

    case "viz":
      return <Viz viz={b.viz} config={b.config} title={b.title} caption={b.caption} />;

    case "figure":
      return (
        <figure class="figure-block">
          <div class="figure-svg" dangerouslySetInnerHTML={{ __html: b.svg }} />
          {b.caption && <figcaption class="figure-caption">{b.caption}</figcaption>}
        </figure>
      );

    case "fileRef":
      return (
        <div class="file-ref">
          {b.label && <div class="file-ref-label">{b.label}</div>}
          <ul>
            {b.files.map((f) => (
              <li key={f.path}>
                <code>{f.path}</code>
                {f.note && <span class="file-ref-note"> — {f.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      );

    case "run":
      return <RunPanel exercise={b.exercise} label={b.label} helper={helper} />;

    case "checklist":
      return <Checklist items={b.items} checks={checks} onToggle={onToggleCheck} />;

    case "analysis":
      return (
        <AnalysisPanel
          exercise={b.exercise}
          clock={b.clock}
          input={b.input}
          output={b.output}
          inputFracBits={b.inputFracBits}
          outputFracBits={b.outputFracBits}
          model={b.model}
          latency={b.latency}
          skew={b.skew}
          inputSkew={b.inputSkew}
          reset={b.reset}
          resetActiveLow={b.resetActiveLow}
          valid={b.valid}
          validActiveLow={b.validActiveLow}
          title={b.title}
          caption={b.caption}
        />
      );

    case "stimulus":
      return (
        <StimulusPanel
          exercise={b.exercise}
          file={b.file}
          entity={b.entity}
          dut={b.dut}
          generics={b.generics}
          clockPort={b.clockPort}
          inputPort={b.inputPort}
          inputWidth={b.inputWidth}
          outputPort={b.outputPort}
          outputWidth={b.outputWidth}
          resetPort={b.resetPort}
          validPort={b.validPort}
          shape={b.shape}
          samples={b.samples}
          amplitude={b.amplitude}
          cycles={b.cycles}
          endCycles={b.endCycles}
          seed={b.seed}
          title={b.title}
          caption={b.caption}
          helper={helper}
        />
      );

    case "solution":
      // Reference solutions stay read-only: editing the answer you were
      // given isn't an exercise.
      return <Solution html={b.html} files={b.files} />;

    default: {
      // Exhaustiveness guard: if a new block kind is added to the schema
      // and not handled above, this line stops compiling.
      const never: never = b;
      return <div class="viz-error">Unhandled block: {JSON.stringify(never)}</div>;
    }
  }
}
