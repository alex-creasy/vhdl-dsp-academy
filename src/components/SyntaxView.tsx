/* ============================================================
   SyntaxView.tsx — what the notation means.

   The glossary answers "what is a CIC filter". This answers "what is
   `<=`", which is a different question and was going unanswered: the
   course explains hardware and treats the language as the vehicle, so
   someone on module 4 was guessing at the punctuation.

   Collapsed by default. A reference is used when it is scannable, and
   twenty entries with their examples open is a wall — you would scroll
   past the one you wanted. Click to expand the example and the gotcha.
   ============================================================ */

import { useMemo, useState } from "preact/hooks";
import { SYNTAX, allSyntax } from "~/content/syntax";
import { MODULE_BY_ID } from "~/content";

interface Props {
  onGoToModule: (id: string) => void;
}

export default function SyntaxView({ onGoToModule }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => {
    if (!q) return SYNTAX;
    return SYNTAX.map((g) => ({
      ...g,
      entries: g.entries.filter(
        (e) =>
          e.token.toLowerCase().includes(q) ||
          e.meaning.toLowerCase().includes(q) ||
          (e.gotcha ?? "").toLowerCase().includes(q) ||
          (e.example ?? "").toLowerCase().includes(q),
      ),
    })).filter((g) => g.entries.length > 0);
  }, [q]);

  const shown = groups.reduce((n, g) => n + g.entries.length, 0);
  const total = allSyntax().length;

  return (
    <div class="glossary syntax-view">
      <h2>VHDL syntax</h2>
      <p>
        {shown} of {total} entries. What the notation means, rather than what it
        is called — click any row for an example and the trap that goes with it.
      </p>

      <input
        class="glossary-search"
        type="search"
        placeholder="Search notation, meanings and examples…"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        autoFocus
      />

      {shown === 0 && (
        <div class="locked-msg">
          Nothing matches “{query}”. The search covers examples too, so try a
          fragment of code — <code>others</code>, <code>rising</code>,{" "}
          <code>port map</code>.
        </div>
      )}

      {groups.map((g) => (
        <section class="syntax-group" key={g.title}>
          <h3>{g.title}</h3>
          <p class="syntax-blurb">{g.blurb}</p>

          <div class="syntax-rows">
            {g.entries.map((e) => {
              const isOpen = Boolean(open[e.token]) || Boolean(q);
              const mod = e.seenIn ? MODULE_BY_ID[e.seenIn] : undefined;
              return (
                <div class={`syntax-row${isOpen ? " open" : ""}`} key={e.token}>
                  <button
                    class="syntax-head"
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpen((o) => ({ ...o, [e.token]: !o[e.token] }))
                    }
                  >
                    <code class="syntax-token">{e.token}</code>
                    <span class="syntax-meaning">{e.meaning}</span>
                    <span class="syntax-caret">{isOpen ? "−" : "+"}</span>
                  </button>

                  {isOpen && (e.example || e.gotcha || mod) && (
                    <div class="syntax-detail">
                      {e.example && (
                        <pre class="code-body syntax-example">
                          <code>{e.example}</code>
                        </pre>
                      )}
                      {e.gotcha && (
                        <p class="syntax-gotcha">
                          <strong>Watch out:</strong> {e.gotcha}
                        </p>
                      )}
                      {mod && mod.state === "built" && (
                        <button
                          class="glossary-jump"
                          type="button"
                          onClick={() => onGoToModule(mod.id)}
                        >
                          first used in {mod.id.toUpperCase()} — {mod.title}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
