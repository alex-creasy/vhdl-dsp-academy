/* ============================================================
   search.ts — matching a module against what someone typed.

   Extracted rather than inlined in the sidebar for the usual reason:
   the interesting behaviour is all in the matching rules, and those are
   testable without a DOM.

   The rules exist because of how people actually look for a module in a
   28-item list. They know roughly what it is called ("fifo"), or they
   know the number they were on ("14"), or they know the folder they had
   open in Vivado ("m22"). All three should work, and none of them is
   what a naive `title.includes(q)` handles.
   ============================================================ */

export interface Searchable {
  id: string;
  title: string;
  tagline?: string;
  group: string;
  /** Position in the course, as shown in the sidebar. */
  sequence: number;
}

/**
 * Does this module match the query?
 *
 * - empty query matches everything
 * - "22" matches m22 by id AND whatever sits at position 22, because a
 *   bare number is ambiguous and guessing wrong is worse than showing
 *   both
 * - "m22" matches only the id
 * - words match against title, tagline and group, in any order, so
 *   "fifo memory" and "memory fifo" behave the same
 */
export function matchesQuery(m: Searchable, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  // A bare number: position or id.
  if (/^\d+$/.test(q)) {
    return m.sequence === Number(q) || m.id === "m" + q.padStart(2, "0");
  }

  // An explicit id, with or without the leading m.
  const asId = /^m\d{1,2}$/.test(q) ? "m" + q.slice(1).padStart(2, "0") : null;
  if (asId) return m.id === asId;

  const hay = [m.id, m.title, m.tagline ?? "", m.group].join(" ").toLowerCase();
  // Every word must appear somewhere, so extra words narrow rather than
  // widen -- which is what typing more is meant to do.
  return q.split(/\s+/).every((w) => hay.includes(w));
}
