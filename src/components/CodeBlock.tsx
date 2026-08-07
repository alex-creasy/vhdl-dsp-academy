/* ============================================================
   CodeBlock.tsx — a syntax-highlighted listing.

   When the block names a `file`, the source is read from the single
   on-disk copy (src/lib/vhdl.ts) rather than from a pasted duplicate.
   That's the whole point: what you read here is what the RUN button
   compiles.
   ============================================================ */

import { useState } from "preact/hooks";
import { tokenizeVHDL } from "~/lib/highlight";
import { vhdlSource, hasVhdl, baseName } from "~/lib/vhdl";

interface Props {
  file?: string;
  name?: string;
  source?: string;
  lang?: "vhdl" | "tcl" | "bat" | "text";
  caption?: string;
}

export default function CodeBlock({ file, name, source, lang = "vhdl", caption }: Props) {
  const [copied, setCopied] = useState(false);

  let code: string;
  let label: string;
  let missing = false;

  if (file) {
    label = baseName(file);
    if (hasVhdl(file)) {
      code = vhdlSource(file);
    } else {
      missing = true;
      code = `-- File not found on disk:\n--   ${file}`;
    }
  } else {
    label = name ?? "snippet";
    code = source ?? "";
  }

  const copy = () => {
    navigator.clipboard.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      },
      () => setCopied(false),
    );
  };

  return (
    <figure class="code-block">
      <div class="code-head">
        <span class="code-name">{label}</span>
        {file && <span class="code-path" title={file}>{file}</span>}
        <button class="code-copy" onClick={copy} type="button">
          {copied ? "COPIED" : "COPY"}
        </button>
      </div>
      <pre class={`code-body${missing ? " code-missing" : ""}`}>
        <code>{lang === "vhdl" ? highlight(code) : code}</code>
      </pre>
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
