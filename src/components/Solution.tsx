/* ============================================================
   Solution.tsx — reveal-on-demand reference solution.

   Collapsed by default and rendered lazily: the listing isn't in the DOM
   until it's asked for, so a stray Ctrl+F or "select all" can't spoil it.
   ============================================================ */

import { useState } from "preact/hooks";
import CodeBlock from "./CodeBlock";

interface Props {
  html: string;
  files: string[];
}

export default function Solution({ html, files }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div class="solution">
      <button class="btn-secondary" type="button" onClick={() => setOpen(!open)}>
        {open ? "HIDE SOLUTION" : "SHOW SOLUTION"}
      </button>
      {open && (
        <div class="solution-body">
          <div dangerouslySetInnerHTML={{ __html: html }} />
          {files.map((f) => (
            <CodeBlock key={f} file={f} lang="vhdl" />
          ))}
        </div>
      )}
    </div>
  );
}
