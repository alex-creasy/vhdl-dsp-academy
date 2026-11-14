/* ============================================================
   Viz.tsx — bridge to the legacy visuals.js renderer toolkit.

   visuals.js is 92 KB of working, tested SVG/canvas renderers with two
   independent test suites behind it (test_visuals_render.js proves they
   draw, test_visuals_math.js proves they draw the right thing). It would
   be pointless to rewrite that as part of a scaffolding exercise, so it
   stays a classic script and this component adapts it.

   It's loaded via a plain <script> tag in app.html. Top-level `const`
   in a classic script lands in the global lexical environment, which
   modules can read — so VIZ_RENDERERS resolves here even though it's not
   a property of window.
   ============================================================ */

import { useEffect, useRef } from "preact/hooks";
import { hasVhdl, vhdlSource } from "~/lib/vhdl";

type Renderer = (root: HTMLElement, cfg: Record<string, unknown>) => void;

declare const VIZ_RENDERERS: Record<string, Renderer> | undefined;
declare function destroyVisuals(): void;

function renderers(): Record<string, Renderer> {
  return typeof VIZ_RENDERERS !== "undefined" && VIZ_RENDERERS ? VIZ_RENDERERS : {};
}

export function vizKinds(): string[] {
  return Object.keys(renderers());
}

interface Props {
  viz: string;
  config?: Record<string, unknown>;
  title?: string;
  caption?: string;
}

export default function Viz({ viz, config = {}, title, caption }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const fn = renderers()[viz];
    if (!fn) {
      el.innerHTML =
        `<div class="viz-error">No renderer registered for visual "${viz}".</div>`;
      return;
    }
    el.innerHTML = "";
    try {
      // A visual that annotates a source file names it in `file` and is
      // handed the text of the one real copy -- never a pasted excerpt,
      // which would drift from what the RUN button compiles.
      const file = typeof config.file === "string" ? config.file : "";
      const cfg = file && hasVhdl(file) ? { ...config, source: vhdlSource(file) } : config;
      fn(el, cfg);
    } catch (err) {
      el.innerHTML = `<div class="viz-error">Visual "${viz}" failed to render: ${
        err instanceof Error ? err.message : String(err)
      }</div>`;
    }
    // Several renderers start requestAnimationFrame loops and self-register
    // for cleanup. Tear them down when this block unmounts, or they keep
    // running against detached DOM after navigation.
    return () => {
      if (typeof destroyVisuals === "function") destroyVisuals();
      el.innerHTML = "";
    };
  }, [viz, JSON.stringify(config)]);

  return (
    <figure class="viz-block">
      {title && <div class="viz-title">{title}</div>}
      <div class="viz-host" ref={host} />
      {caption && <figcaption class="viz-caption">{caption}</figcaption>}
    </figure>
  );
}
