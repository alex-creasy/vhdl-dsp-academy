/* ============================================================
   ModuleNav.tsx — "previous / next module" under the content.

   Added when the course passed 28 modules. Up to then the sidebar was
   the only way to move, which is fine for a list you can see all of and
   annoying for one you have to scroll and then find your place in.

   Follows reading order, not id order, so it agrees with the numbers on
   screen. Unbuilt modules are skipped by neighbours().
   ============================================================ */

import { neighbours, sequenceOf } from "~/content";

interface Props {
  id: string;
  onGo: (id: string) => void;
}

export default function ModuleNav({ id, onGo }: Props) {
  const { prev, next } = neighbours(id);
  if (!prev && !next) return null;

  return (
    <nav class="module-nav" aria-label="Module navigation">
      {prev ? (
        <button type="button" class="module-nav-btn prev" onClick={() => onGo(prev.id)}>
          <span class="module-nav-dir">&#8592; PREVIOUS</span>
          <span class="module-nav-title">
            {sequenceOf(prev.id)}. {prev.title}
          </span>
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button type="button" class="module-nav-btn next" onClick={() => onGo(next.id)}>
          <span class="module-nav-dir">NEXT &#8594;</span>
          <span class="module-nav-title">
            {sequenceOf(next.id)}. {next.title}
          </span>
        </button>
      ) : (
        <span />
      )}
    </nav>
  );
}
