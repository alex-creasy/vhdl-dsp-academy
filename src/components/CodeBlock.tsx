/* ============================================================
   CodeBlock.tsx — a syntax-highlighted listing, optionally editable.

   When the block names a `file`, the source is read from the single
   on-disk copy (src/lib/vhdl.ts) rather than from a pasted duplicate.
   That's the whole point: what you read here is what the RUN button
   compiles.

   The same property is what makes editing safe to offer. Because the
   listing IS the file, an edit here is an edit to the thing that gets
   simulated -- there's no second copy to drift out of step.
   ============================================================ */

import { useEffect, useState } from "preact/hooks";
import { tokenizeVHDL } from "~/lib/highlight";
import { vhdlSource, hasVhdl, baseName } from "~/lib/vhdl";
import { saveFile, revertFile, readFile } from "~/lib/api";
import Editor from "./Editor";

interface Props {
  file?: string;
  name?: string;
  source?: string;
  lang?: "vhdl" | "tcl" | "bat" | "text";
  caption?: string;
  /** Exercise this file belongs to. Editing is offered only with one. */
  exercise?: string;
  /** False when the helper has no simulator, so saving would be pointless. */
  canEdit?: boolean;
  /** Told when the file on disk changed, so a stale run result can be cleared. */
  onSaved?: () => void;
}

export default function CodeBlock({
  file, name, source, lang = "vhdl", caption, exercise, canEdit = false, onSaved,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // What the file actually says on disk, once we have asked.
  //
  // The bundled snapshot below is frozen at build time, so after a save
  // it is stale -- and it is the value `dirty` compares against. That is
  // why DONE stayed disabled forever after saving ("Save or revert
  // first" on a file that had just been saved), and why switching tabs
  // showed the pre-edit text back.
  const [live, setLive] = useState<string | null>(null);

  // If this instance is ever pointed at a different file, drop the draft.
  //
  // Belt and braces. Blocks.tsx now keys by file identity, so in normal
  // operation this never fires -- switching tabs unmounts the component
  // instead. It exists because the alternative failure is showing one
  // file's unsaved edits under another file's name, which is both
  // confusing and one click away from writing them there. A draft is
  // only ever meaningful for the file it was typed against.
  const identity = file ?? name ?? "";
  const [boundTo, setBoundTo] = useState(identity);
  if (boundTo !== identity) {
    setBoundTo(identity);
    setDraft(null);
    setLive(null);
    setEditing(false);
    setStatus("");
    setError("");
  }

  // Read the real file on mount. Cheap, and the only way to know what is
  // there after this session or any previous one has written to it.
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    void readFile(file).then((text) => {
      if (!cancelled && text !== null) setLive(text);
    });
    return () => { cancelled = true; };
  }, [file]);

  let onDisk: string;
  let label: string;
  let missing = false;

  if (file) {
    label = baseName(file);
    if (live !== null) {
      onDisk = live;
    } else if (hasVhdl(file)) {
      onDisk = vhdlSource(file);
    } else {
      missing = true;
      onDisk = `-- File not found on disk:\n--   ${file}`;
    }
  } else {
    label = name ?? "snippet";
    onDisk = source ?? "";
  }

  const code = draft ?? onDisk;
  const dirty = draft !== null && draft !== onDisk;
  // A testbench is the grading contract. Editable if you insist, but the
  // point of the exercise is to make it pass, not to change what it asks.
  const isTestbench = /_tb\.vhd$/.test(file ?? "");
  const editable = Boolean(file && exercise && canEdit && !missing);

  const copy = () => {
    navigator.clipboard.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      },
      () => setCopied(false),
    );
  };

  const save = async () => {
    if (!file || !exercise || draft === null) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const r = await saveFile(exercise, file, draft);
      // What was just written IS the file now. Adopting it as the
      // baseline is what makes the block clean again: DONE re-enables,
      // and leaving the tab no longer looks like losing the work.
      setLive(draft);
      setDraft(null);
      setStatus(`saved · ${r.bytes} bytes`);
      onSaved?.();
      setTimeout(() => setStatus(""), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const revert = async () => {
    if (!file || !exercise) return;
    setBusy(true);
    setError("");
    try {
      const r = await revertFile(exercise, file);
      setLive(r.content);
      setDraft(null);
      setStatus("reverted to original");
      onSaved?.();
      setTimeout(() => setStatus(""), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <figure class={`code-block${editing ? " editing" : ""}`}>
      <div class="code-head">
        <span class="code-name">{label}</span>
        {dirty && <span class="code-dirty" title="unsaved changes">●</span>}
        {file && (
          <span class="code-path" title={file}>
            {file}
          </span>
        )}
        {editable && (
          <button
            class="code-copy"
            type="button"
            onClick={() => {
              if (editing && dirty) return; // don't drop unsaved work
              setEditing(!editing);
              if (editing) setDraft(null);
            }}
            title={editing && dirty ? "Save or revert first" : undefined}
            disabled={editing && dirty}
          >
            {editing ? "DONE" : "✎ EDIT"}
          </button>
        )}
        <button class="code-copy" onClick={copy} type="button">
          {copied ? "COPIED" : "COPY"}
        </button>
      </div>

      {editing ? (
        <Editor value={code} onChange={setDraft} onSave={save} />
      ) : (
        <pre class={`code-body${missing ? " code-missing" : ""}`}>
          <code>{lang === "vhdl" ? highlight(code) : code}</code>
        </pre>
      )}

      {editing && (
        <div class="code-editbar">
          <button class="btn-run" type="button" onClick={save} disabled={!dirty || busy}>
            {busy ? "…" : "SAVE"}
          </button>
          <button
            class="btn-secondary"
            type="button"
            onClick={() => setDraft(null)}
            disabled={!dirty || busy}
          >
            DISCARD
          </button>
          <button class="btn-secondary" type="button" onClick={revert} disabled={busy}>
            REVERT TO ORIGINAL
          </button>
          <span class="code-editnote">
            {error ? (
              <em class="err">{error}</em>
            ) : status ? (
              <em class="ok">{status}</em>
            ) : isTestbench ? (
              "this is the testbench — it defines what passing means"
            ) : (
              "Ctrl+S to save · run the exercise below to see the effect"
            )}
          </span>
        </div>
      )}

      {caption && <figcaption class="code-caption">{caption}</figcaption>}
    </figure>
  );
}

function highlight(src: string) {
  return tokenizeVHDL(src).map((tok, i) =>
    tok.t === "txt" ? (
      tok.v
    ) : (
      <span key={i} class={`tok-${tok.t}`}>
        {tok.v}
      </span>
    ),
  );
}
