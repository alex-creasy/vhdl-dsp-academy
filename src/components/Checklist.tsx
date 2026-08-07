/* ============================================================
   Checklist.tsx — coursework completion.

   The items come from the module's own schema data and the ticked state
   is keyed by those same ids. There is no second list anywhere for the
   two to disagree with — which is precisely the bug this replaces.
   ============================================================ */

interface Props {
  items: { id: string; label: string }[];
  checks: Record<string, boolean>;
  onToggle: (id: string) => void;
}

export default function Checklist({ items, checks, onToggle }: Props) {
  const done = items.filter((i) => checks[i.id]).length;

  return (
    <div class="checklist">
      <div class="checklist-head">
        <span class="checklist-title">Completion checklist</span>
        <span class="checklist-count">
          {done} / {items.length}
        </span>
      </div>
      {items.map((item) => {
        const on = Boolean(checks[item.id]);
        return (
          <button
            key={item.id}
            type="button"
            class={`check-item${on ? " done" : ""}`}
            aria-pressed={on}
            onClick={() => onToggle(item.id)}
          >
            <span class="check-box" />
            <span class="check-label">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
