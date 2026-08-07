/* ============================================================
   GlossaryView.tsx — searchable reference.

   Every term links back to the module that introduces it. A glossary
   that only defines things is a dead end; the useful move when you've
   half-remembered a term is to jump to where it was taught.
   ============================================================ */

import { useMemo, useState } from "preact/hooks";
import { searchGlossary } from "~/content/glossary";
import { MODULE_BY_ID } from "~/content";

interface Props {
  onGoToModule: (id: string) => void;
}

export default function GlossaryView({ onGoToModule }: Props) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchGlossary(query), [query]);

  return (
    <div class="glossary">
      <h2>Glossary</h2>
      <p>
        {results.length} of {searchGlossary("").length} terms. Each links to the
        module that introduces it.
      </p>

      <input
        class="glossary-search"
        type="search"
        placeholder="Search terms and definitions…"
        value={query}
        onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        // A reference you have to reach for the mouse to use gets used less.
        autoFocus
      />

      {results.length === 0 && (
        <div class="locked-msg">
          Nothing matches “{query}”. Try a shorter word — the search covers
          definitions as well as terms.
        </div>
      )}

      <dl class="glossary-list">
        {results.map((e) => {
          const mod = MODULE_BY_ID[e.module];
          return (
            <div class="glossary-item" key={e.term}>
              <dt class="glossary-term">{e.term}</dt>
              <dd>
                <span class="glossary-def" dangerouslySetInnerHTML={{ __html: e.def }} />
                {mod && (
                  <button
                    class="glossary-tag"
                    type="button"
                    onClick={() => onGoToModule(e.module)}
                    title={mod.title}
                  >
                    {e.module.toUpperCase()}
                  </button>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
