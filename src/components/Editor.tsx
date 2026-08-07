/* ============================================================
   Editor.tsx — edit VHDL without leaving the app.

   This closes the loop the course actually runs on: read the example,
   change something, run it, look at the waveform, understand why it
   changed. Every alt-tab out to a separate editor is a break in that.

   Writes go through /api/save, which will only accept a file the named
   exercise already declares in exercises.json -- see the comment on
   _do_save in tools/waveform_server.py. The editor cannot widen that,
   and shouldn't try to.
   ============================================================ */

import { useEffect, useRef, useState } from "preact/hooks";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { StreamLanguage, syntaxHighlighting, HighlightStyle } from "@codemirror/language";
import { vhdl } from "@codemirror/legacy-modes/mode/vhdl";
import { tags as t } from "@lezer/highlight";

/* Match the app's palette rather than importing a stock CodeMirror theme —
   an editor that looks foreign to the page it's embedded in reads as a
   widget bolted on, which is exactly what this isn't. */
const highlight = HighlightStyle.define([
  { tag: t.keyword, color: "#4FB8FF" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#5C6B73", fontStyle: "italic" },
  { tag: [t.string, t.character], color: "#39FF9F" },
  { tag: [t.number, t.integer, t.float], color: "#FFB454" },
  { tag: [t.operator, t.punctuation], color: "#9DB2BA" },
  { tag: [t.typeName, t.className], color: "#B57BFF" },
]);

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "transparent", color: "#C9D3D6", fontSize: "12.5px" },
    ".cm-content": { fontFamily: "'JetBrains Mono', monospace", padding: "12px 0" },
    ".cm-gutters": {
      backgroundColor: "transparent",
      color: "#4A565C",
      border: "none",
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: "11px",
    },
    ".cm-activeLine": { backgroundColor: "rgba(79,184,255,0.05)" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#7C8A91" },
    "&.cm-focused": { outline: "none" },
    ".cm-cursor": { borderLeftColor: "#39FF9F" },
    ".cm-selectionBackground, ::selection": { backgroundColor: "rgba(79,184,255,0.22)" },
    ".cm-scroller": { lineHeight: "1.6", overflow: "auto", maxHeight: "480px" },
  },
  { dark: true },
);

interface Props {
  value: string;
  onChange: (next: string) => void;
  /** Ctrl/Cmd+S — save without reaching for the mouse. */
  onSave?: () => void;
  readOnly?: boolean;
}

export default function Editor({ value, onChange, onSave, readOnly = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // Kept in a ref so the extension closure never captures a stale prop.
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  onChangeRef.current = onChange;
  onSaveRef.current = onSave;

  useEffect(() => {
    if (!host.current) return;

    const extensions: Extension[] = [
      lineNumbers(),
      history(),
      highlightActiveLine(),
      syntaxHighlighting(highlight),
      StreamLanguage.define(vhdl),
      theme,
      keymap.of([
        {
          key: "Mod-s",
          preventDefault: true,
          run: () => {
            onSaveRef.current?.();
            return true;
          },
        },
        // Before defaultKeymap so Tab indents rather than moving focus.
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) onChangeRef.current(u.state.doc.toString());
      }),
      EditorView.editable.of(!readOnly),
      EditorState.readOnly.of(readOnly),
    ];

    const v = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: host.current,
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // Deliberately not reacting to `value`: CodeMirror owns the document
    // once mounted, and resetting it on every keystroke would fight the
    // user's cursor. External replacements go through the effect below.
  }, [readOnly]);

  // Only push an external value in when it genuinely differs — this fires
  // for "revert", not for the user's own typing.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current === value) return;
    v.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  return <div class="cm-host" ref={host} />;
}
