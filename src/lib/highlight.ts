/* ============================================================
   highlight.ts — lightweight VHDL-2008 syntax highlighting.

   Ported from v1's highlightVHDL(). Deliberately not a real parser: it
   tokenises in one pass so comments and strings win over keywords, which
   is the only thing a naive keyword-replace gets wrong badly enough to
   look broken.
   ============================================================ */

const KEYWORDS = new Set([
  "entity", "architecture", "is", "begin", "end", "port", "in", "out", "inout",
  "signal", "process", "if", "then", "else", "elsif", "case", "when", "others",
  "and", "or", "not", "xor", "nand", "nor", "xnor", "library", "use", "of",
  "type", "constant", "variable", "downto", "to", "for", "generate", "generic",
  "map", "component", "function", "return", "loop", "while", "wait", "until",
  "assert", "report", "severity", "with", "select", "record", "array", "range",
  "subtype", "package", "body", "procedure", "null", "open", "all", "after",
  "rising_edge", "falling_edge", "std_logic", "std_logic_vector", "integer",
  "unsigned", "signed", "boolean", "natural", "positive", "string", "bit",
  "others", "severity", "note", "warning", "error", "failure",
]);

export type Tok = { t: "kw" | "com" | "str" | "num" | "txt"; v: string };

/** Tokenise VHDL source. Comments and strings take precedence over keywords. */
export function tokenizeVHDL(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  let buf = "";

  const flush = () => {
    if (buf) { out.push({ t: "txt", v: buf }); buf = ""; }
  };

  while (i < src.length) {
    const two = src.slice(i, i + 2);

    // -- line comment
    if (two === "--") {
      flush();
      let j = src.indexOf("\n", i);
      if (j === -1) j = src.length;
      out.push({ t: "com", v: src.slice(i, j) });
      i = j;
      continue;
    }

    // "string" or 'c' character literal
    const ch = src[i]!;
    if (ch === '"' || ch === "'") {
      const close = src.indexOf(ch, i + 1);
      // A lone quote (e.g. an apostrophe in a comment we didn't catch) —
      // treat as plain text rather than swallowing the rest of the file.
      if (close !== -1 && close - i <= 64) {
        flush();
        out.push({ t: "str", v: src.slice(i, close + 1) });
        i = close + 1;
        continue;
      }
    }

    // identifier / keyword
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j]!)) j++;
      const word = src.slice(i, j);
      if (KEYWORDS.has(word.toLowerCase())) {
        flush();
        out.push({ t: "kw", v: word });
      } else {
        buf += word;
      }
      i = j;
      continue;
    }

    // number
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9_.eE#xX]/.test(src[j]!)) j++;
      flush();
      out.push({ t: "num", v: src.slice(i, j) });
      i = j;
      continue;
    }

    buf += ch;
    i++;
  }
  flush();
  return out;
}
