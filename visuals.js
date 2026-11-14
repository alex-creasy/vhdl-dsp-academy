/* ============================================================
   WAVEFORM — VISUAL TOOLKIT
   Interactive diagrams, timing charts and animations for the course.

   Loaded BEFORE app.js (see index.html) because app.js's module content
   calls viz() at definition time.

   Design rules this file sticks to:
     - Pure inline SVG / Canvas / JS. No CDN, no build step, no image
       files — the app stays a single offline folder you can double-click.
     - Every renderer is passive until initialised: module content emits a
       placeholder <div class="viz">, and initVisuals() wires it up after
       the panel is in the DOM.
     - Any renderer starting an animation returns a cleanup function, so
       switching module/tab cancels it instead of leaking rAF loops.
   ============================================================ */

// ---------- CORE ----------

const VIZ_RENDERERS = {};
let activeVizCleanups = [];

/* Emits a placeholder for a visual. Called inside module content strings.
   kind    : key into VIZ_RENDERERS
   cfg     : plain-JSON config passed to the renderer
   opts    : { title, caption } */
function viz(kind, cfg, opts) {
  cfg = cfg || {};
  opts = opts || {};
  const id = "viz_" + Math.random().toString(36).slice(2, 9);
  const cfgStr = encodeURIComponent(JSON.stringify(cfg));
  return `<div class="viz" id="${id}" data-viz-kind="${kind}" data-viz-cfg="${cfgStr}">
    ${opts.title ? `<div class="viz-title">${opts.title}</div>` : ""}
    <div class="viz-body"></div>
    ${opts.caption ? `<div class="viz-caption">${opts.caption}</div>` : ""}
  </div>`;
}

/* Tear down anything animating from a previous render. */
function destroyVisuals() {
  activeVizCleanups.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } });
  activeVizCleanups = [];
}

/* Find every uninitialised .viz placeholder under root and render it. */
function initVisuals(root) {
  const scope = root || document;
  scope.querySelectorAll(".viz").forEach(el => {
    if (el.dataset.vizReady === "1") return;
    const kind = el.dataset.vizKind;
    const renderer = VIZ_RENDERERS[kind];
    const body = el.querySelector(".viz-body");
    if (!renderer || !body) {
      if (body) body.innerHTML = `<div class="viz-error">No renderer registered for "${kind}".</div>`;
      return;
    }
    let cfg = {};
    try { cfg = JSON.parse(decodeURIComponent(el.dataset.vizCfg || "%7B%7D")); } catch (e) { /* default */ }
    try {
      const cleanup = renderer(body, cfg);
      if (typeof cleanup === "function") activeVizCleanups.push(cleanup);
      el.dataset.vizReady = "1";
    } catch (e) {
      body.innerHTML = `<div class="viz-error">This visual failed to render: ${e.message}</div>`;
    }
  });
}

// ---------- SMALL HELPERS ----------

const VIZ_COLORS = {
  high: "#39FF9F", clk: "#4FB8FF", warn: "#FFB454", stretch: "#B57BFF",
  bad: "#FF6B6B", text: "#E6EDF0", dim: "#7C8A91", faint: "#4A565C",
  grid: "#1E272C", panel: "#12181C", raised: "#161D22",
};

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

/* Builds a control bar. items: array of
   {type:'button', label, onClick}
   {type:'toggle', label, value, onChange}
   {type:'slider', label, min, max, step, value, onChange, fmt}
   {type:'readout', label, id}                                          */
function vizControls(container, items) {
  const bar = document.createElement("div");
  bar.className = "viz-controls";
  items.forEach(item => {
    if (item.type === "button") {
      const b = document.createElement("button");
      b.className = "viz-btn";
      b.textContent = item.label;
      b.onclick = () => item.onClick(b);
      bar.appendChild(b);
      item.el = b;
    } else if (item.type === "toggle") {
      const b = document.createElement("button");
      b.className = "viz-toggle" + (item.value ? " on" : "");
      b.innerHTML = `${item.label} <span class="viz-toggle-state">${item.value ? "1" : "0"}</span>`;
      b.onclick = () => {
        item.value = !item.value;
        b.classList.toggle("on", item.value);
        b.querySelector(".viz-toggle-state").textContent = item.value ? "1" : "0";
        item.onChange(item.value);
      };
      bar.appendChild(b);
      item.el = b;
    } else if (item.type === "slider") {
      const wrap = document.createElement("label");
      wrap.className = "viz-slider";
      const out = document.createElement("span");
      out.className = "viz-slider-val";
      const fmt = item.fmt || (v => v);
      out.textContent = fmt(item.value);
      const inp = document.createElement("input");
      inp.type = "range";
      inp.min = item.min; inp.max = item.max; inp.step = item.step || 1; inp.value = item.value;
      inp.oninput = () => {
        const v = Number(inp.value);
        out.textContent = fmt(v);
        item.onChange(v);
      };
      wrap.innerHTML = `<span class="viz-slider-label">${item.label}</span>`;
      wrap.appendChild(inp);
      wrap.appendChild(out);
      bar.appendChild(wrap);
      item.el = inp;
    } else if (item.type === "readout") {
      const s = document.createElement("span");
      s.className = "viz-readout";
      s.innerHTML = `<span class="viz-readout-label">${item.label}</span><span class="viz-readout-val" id="${item.id}">—</span>`;
      bar.appendChild(s);
      item.el = s;
    }
  });
  container.appendChild(bar);
  return bar;
}

/* ---------- TIMING DIAGRAM PRIMITIVE ----------
   Renders a classic logic-analyzer style timing chart.
   opts:
     cycles   : number of clock cycles to draw
     signals  : [{ name, type:'clk'|'bit'|'bus', values:[...], color }]
                bit  -> values are 0/1
                bus  -> values are strings (drawn as hex-style cells)
                clk  -> values ignored, drawn as a square wave
     marks    : [{ cycle, label, color }]   vertical annotation lines
     cursor   : cycle index to highlight (or null)                        */
function timingDiagramSVG(opts) {
  const cycles = opts.cycles;
  const signals = opts.signals;
  const cw = opts.cellWidth || 46;      // px per cycle
  const rowH = 34;
  const labelW = opts.labelWidth || 96;
  const topPad = 20, botPad = 8;
  const w = labelW + cycles * cw + 14;
  const h = topPad + signals.length * rowH + botPad;

  let s = `<svg viewBox="0 0 ${w} ${h}" class="viz-svg" style="min-width:${Math.min(w, 860)}px">`;

  // cycle number ruler + vertical gridlines
  for (let c = 0; c <= cycles; c++) {
    const x = labelW + c * cw;
    s += `<line x1="${x}" y1="${topPad - 6}" x2="${x}" y2="${h - botPad}" stroke="${VIZ_COLORS.grid}" stroke-width="1"/>`;
    if (c < cycles) {
      s += `<text x="${x + cw / 2}" y="${topPad - 9}" class="viz-tick" text-anchor="middle">${c}</text>`;
    }
  }

  // cursor highlight
  if (opts.cursor !== null && opts.cursor !== undefined && opts.cursor >= 0 && opts.cursor < cycles) {
    const x = labelW + opts.cursor * cw;
    s += `<rect x="${x}" y="${topPad - 6}" width="${cw}" height="${h - botPad - topPad + 6}"
            fill="${VIZ_COLORS.clk}" opacity="0.10"/>`;
  }

  signals.forEach((sig, i) => {
    const yTop = topPad + i * rowH + 5;
    const yBot = yTop + 18;
    const color = sig.color || (sig.type === "clk" ? VIZ_COLORS.clk : VIZ_COLORS.high);
    s += `<text x="${labelW - 10}" y="${yBot - 4}" class="viz-signame" text-anchor="end">${esc(sig.name)}</text>`;

    if (sig.type === "clk") {
      let d = "";
      for (let c = 0; c < cycles; c++) {
        const x0 = labelW + c * cw, xm = x0 + cw / 2, x1 = x0 + cw;
        d += (c === 0 ? `M${x0},${yBot}` : "") + ` L${xm},${yBot} L${xm},${yTop} L${x1},${yTop} L${x1},${yBot}`;
      }
      s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.6"/>`;
    } else if (sig.type === "bus") {
      for (let c = 0; c < cycles; c++) {
        const x0 = labelW + c * cw, x1 = x0 + cw;
        const val = sig.values[c];
        const changed = c === 0 || sig.values[c - 1] !== val;
        const bev = 4;
        if (val === null || val === undefined) {
          s += `<line x1="${x0}" y1="${(yTop + yBot) / 2}" x2="${x1}" y2="${(yTop + yBot) / 2}"
                  stroke="${VIZ_COLORS.faint}" stroke-width="1.4" stroke-dasharray="3 3"/>`;
        } else {
          if (changed) {
            s += `<path d="M${x0},${(yTop + yBot) / 2} L${x0 + bev},${yTop} L${x1},${yTop}
                          M${x0},${(yTop + yBot) / 2} L${x0 + bev},${yBot} L${x1},${yBot}"
                    fill="none" stroke="${color}" stroke-width="1.5"/>`;
          } else {
            s += `<path d="M${x0},${yTop} L${x1},${yTop} M${x0},${yBot} L${x1},${yBot}"
                    fill="none" stroke="${color}" stroke-width="1.5"/>`;
          }
          s += `<text x="${x0 + cw / 2}" y="${yBot - 5}" class="viz-busval" text-anchor="middle">${esc(val)}</text>`;
        }
      }
    } else { // bit
      let d = "";
      let prev = null;
      for (let c = 0; c < cycles; c++) {
        const x0 = labelW + c * cw, x1 = x0 + cw;
        const v = sig.values[c];
        const y = v ? yTop : yBot;
        if (c === 0) d += `M${x0},${y}`;
        else if (prev !== v) d += ` L${x0},${y}`;
        d += ` L${x1},${y}`;
        prev = v;
      }
      s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    }
  });

  // annotation marks
  (opts.marks || []).forEach(m => {
    const x = labelW + m.cycle * cw + cw / 2;
    const col = m.color || VIZ_COLORS.warn;
    s += `<line x1="${x}" y1="${topPad - 6}" x2="${x}" y2="${h - botPad}" stroke="${col}"
            stroke-width="1.2" stroke-dasharray="4 3" opacity="0.9"/>`;
    if (m.label) {
      s += `<text x="${x}" y="${h - botPad + 2}" class="viz-mark" text-anchor="middle" fill="${col}">${esc(m.label)}</text>`;
    }
  });

  s += `</svg>`;
  return s;
}

/* ---------- XY PLOT PRIMITIVE ----------
   series: [{ points:[[x,y],...], color, mode:'line'|'stem'|'dot', label }] */
function plotXY(opts) {
  const w = opts.width || 520, h = opts.height || 190;
  const padL = opts.padL || 42, padR = 12, padT = 14, padB = 26;
  const xMin = opts.xMin, xMax = opts.xMax, yMin = opts.yMin, yMax = opts.yMax;
  const sx = v => padL + (v - xMin) / (xMax - xMin) * (w - padL - padR);
  const sy = v => h - padB - (v - yMin) / (yMax - yMin) * (h - padT - padB);

  let s = `<svg viewBox="0 0 ${w} ${h}" class="viz-svg">`;
  s += `<rect x="${padL}" y="${padT}" width="${w - padL - padR}" height="${h - padT - padB}"
          fill="none" stroke="${VIZ_COLORS.grid}"/>`;

  // gridlines + axis labels
  const yTicks = opts.yTicks || 4;
  for (let i = 0; i <= yTicks; i++) {
    const v = yMin + (yMax - yMin) * i / yTicks;
    const y = sy(v);
    s += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="${VIZ_COLORS.grid}" opacity="0.6"/>`;
    s += `<text x="${padL - 6}" y="${y + 3}" class="viz-tick" text-anchor="end">${opts.yFmt ? opts.yFmt(v) : v.toFixed(0)}</text>`;
  }
  if (yMin < 0 && yMax > 0) {
    s += `<line x1="${padL}" y1="${sy(0)}" x2="${w - padR}" y2="${sy(0)}" stroke="${VIZ_COLORS.dim}" stroke-width="1"/>`;
  }
  const xTicks = opts.xTicks || 0;
  for (let i = 0; i <= xTicks; i++) {
    const v = xMin + (xMax - xMin) * i / xTicks;
    s += `<text x="${sx(v)}" y="${h - padB + 14}" class="viz-tick" text-anchor="middle">${opts.xFmt ? opts.xFmt(v) : v.toFixed(0)}</text>`;
  }
  if (opts.xLabel) s += `<text x="${(w + padL) / 2}" y="${h - 2}" class="viz-axlabel" text-anchor="middle">${esc(opts.xLabel)}</text>`;
  if (opts.yLabel) s += `<text x="10" y="${(h) / 2}" class="viz-axlabel" text-anchor="middle" transform="rotate(-90 10 ${h / 2})">${esc(opts.yLabel)}</text>`;

  (opts.series || []).forEach(ser => {
    const col = ser.color || VIZ_COLORS.high;
    if (ser.mode === "stem") {
      ser.points.forEach(([x, y]) => {
        s += `<line x1="${sx(x)}" y1="${sy(0)}" x2="${sx(x)}" y2="${sy(y)}" stroke="${col}" stroke-width="1.6"/>`;
        s += `<circle cx="${sx(x)}" cy="${sy(y)}" r="3.2" fill="${col}"/>`;
      });
    } else if (ser.mode === "dot") {
      ser.points.forEach(([x, y]) => {
        s += `<circle cx="${sx(x)}" cy="${sy(y)}" r="3" fill="${col}"/>`;
      });
    } else {
      const d = ser.points.map(([x, y], i) => `${i ? "L" : "M"}${sx(x).toFixed(2)},${sy(y).toFixed(2)}`).join(" ");
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${ser.width || 1.8}"
              ${ser.dash ? `stroke-dasharray="${ser.dash}"` : ""}/>`;
    }
  });

  s += `</svg>`;
  return s;
}

/* Simple animation-loop helper that self-registers for cleanup.
   step(dtMs, elapsedMs) is called each frame while running.
   If `el` is supplied, the loop keeps its rAF alive but does no work
   while that element is off-screen — so an animation left playing on the
   Theory tab doesn't keep burning frames once you switch to Examples,
   and resumes exactly where it was when you come back.               */
function vizLoop(step, el) {
  let raf = null, last = null, start = null, running = false;
  function visible() {
    if (!el) return true;
    return el.isConnected !== false && el.offsetParent !== null;
  }
  function frame(ts) {
    if (!running) return;
    if (!visible()) { last = ts; raf = requestAnimationFrame(frame); return; }
    if (start === null) { start = ts; last = ts; }
    const dt = ts - last;
    last = ts;
    step(dt, ts - start);
    raf = requestAnimationFrame(frame);
  }
  return {
    start() { if (!running) { running = true; last = null; start = null; raf = requestAnimationFrame(frame); } },
    stop()  { running = false; if (raf) cancelAnimationFrame(raf); raf = null; },
    get running() { return running; },
    cleanup() { running = false; if (raf) cancelAnimationFrame(raf); raf = null; },
  };
}

/* Standard play/pause + step + reset control set used by most animations.
   Returns the loop object; caller supplies onTick (advance one step) and onReset. */
function vizPlayback(container, opts) {
  const intervalMs = opts.intervalMs || 700;
  let acc = 0;
  const loop = vizLoop((dt) => {
    acc += dt;
    // clamp: after a long hidden/backgrounded stretch, don't fire a burst of catch-up ticks
    if (acc > intervalMs * 3) acc = intervalMs;
    while (acc >= intervalMs) { acc -= intervalMs; opts.onTick(); }
  }, container);
  const playBtn = { type: "button", label: "▶ PLAY", onClick: (b) => {
    if (loop.running) { loop.stop(); b.textContent = "▶ PLAY"; }
    else { loop.start(); b.textContent = "⏸ PAUSE"; }
  }};
  const items = [
    playBtn,
    { type: "button", label: "STEP ›", onClick: () => { loop.stop(); if (playBtn.el) playBtn.el.textContent = "▶ PLAY"; opts.onTick(); } },
    { type: "button", label: "↺ RESET", onClick: () => { loop.stop(); if (playBtn.el) playBtn.el.textContent = "▶ PLAY"; acc = 0; opts.onReset(); } },
  ];
  if (opts.extraControls) items.push(...opts.extraControls);
  vizControls(container, items);
  return loop;
}

// ============================================================
//  MODULE 1 — combinational logic
// ============================================================

/* Interactive logic gate: toggle the inputs, watch the output follow
   continuously — reinforcing "this is always-on hardware, not a
   sequence of instructions". */
VIZ_RENDERERS.gate = function (root, cfg) {
  const op = cfg.op || "and";
  let a = 0, b = 0;
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function compute() {
    switch (op) {
      case "and": return a & b;
      case "or":  return a | b;
      case "xor": return a ^ b;
      default:    return a & b;
    }
  }

  function draw() {
    const y = compute();
    const onCol = VIZ_COLORS.high, offCol = VIZ_COLORS.faint;
    const ac = a ? onCol : offCol, bc = b ? onCol : offCol, yc = y ? onCol : offCol;
    wrap.innerHTML = `
      <svg viewBox="0 0 420 150" class="viz-svg">
        <line x1="20" y1="50" x2="150" y2="50" stroke="${ac}" stroke-width="2.5"/>
        <line x1="20" y1="100" x2="150" y2="100" stroke="${bc}" stroke-width="2.5"/>
        <text x="14" y="45" class="viz-pinlabel" text-anchor="end" fill="${ac}">a=${a}</text>
        <text x="14" y="105" class="viz-pinlabel" text-anchor="end" fill="${bc}">b=${b}</text>
        ${op === "and"
          ? `<path d="M150,25 L195,25 A50,50 0 0 1 195,125 L150,125 Z" fill="${VIZ_COLORS.raised}" stroke="${VIZ_COLORS.clk}" stroke-width="2"/>`
          : `<path d="M148,25 Q178,75 148,125 Q215,125 245,75 Q215,25 148,25 Z" fill="${VIZ_COLORS.raised}" stroke="${VIZ_COLORS.clk}" stroke-width="2"/>`}
        ${op === "xor" ? `<path d="M138,25 Q168,75 138,125" fill="none" stroke="${VIZ_COLORS.clk}" stroke-width="2"/>` : ""}
        <text x="${op === "and" ? 190 : 185}" y="80" class="viz-gatelabel" text-anchor="middle">${op.toUpperCase()}</text>
        <line x1="${op === "and" ? 245 : 245}" y1="75" x2="340" y2="75" stroke="${yc}" stroke-width="2.5"/>
        <circle cx="350" cy="75" r="9" fill="${y ? onCol : VIZ_COLORS.panel}" stroke="${yc}" stroke-width="2"/>
        <text x="368" y="80" class="viz-pinlabel" fill="${yc}">y=${y}</text>
      </svg>`;
  }

  vizControls(root, [
    { type: "toggle", label: "a", value: false, onChange: v => { a = v ? 1 : 0; draw(); } },
    { type: "toggle", label: "b", value: false, onChange: v => { b = v ? 1 : 0; draw(); } },
  ]);
  draw();
};

/* 4-to-1 mux: change sel, watch the selected path light up. */
VIZ_RENDERERS.mux4 = function (root, cfg) {
  let sel = 0;
  const dvals = [1, 0, 1, 1];
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const rows = dvals.map((v, i) => {
      const active = i === sel;
      const col = active ? VIZ_COLORS.high : VIZ_COLORS.faint;
      const y = 30 + i * 34;
      return `
        <line x1="30" y1="${y}" x2="150" y2="${y}" stroke="${col}" stroke-width="${active ? 2.6 : 1.6}"/>
        <text x="24" y="${y + 4}" class="viz-pinlabel" text-anchor="end" fill="${col}">d${i}=${v}</text>
        ${active ? `<circle cx="150" cy="${y}" r="4" fill="${VIZ_COLORS.high}"/>` : ""}`;
    }).join("");
    const outv = dvals[sel];
    wrap.innerHTML = `
      <svg viewBox="0 0 430 190" class="viz-svg">
        ${rows}
        <path d="M150,14 L200,40 L200,150 L150,176 Z" fill="${VIZ_COLORS.raised}" stroke="${VIZ_COLORS.clk}" stroke-width="2"/>
        <text x="175" y="99" class="viz-gatelabel" text-anchor="middle">MUX</text>
        <line x1="175" y1="176" x2="175" y2="188" stroke="${VIZ_COLORS.warn}" stroke-width="2"/>
        <text x="182" y="188" class="viz-pinlabel" fill="${VIZ_COLORS.warn}">sel="${sel.toString(2).padStart(2, "0")}"</text>
        <line x1="200" y1="95" x2="330" y2="95" stroke="${VIZ_COLORS.high}" stroke-width="2.6"/>
        <circle cx="340" cy="95" r="9" fill="${outv ? VIZ_COLORS.high : VIZ_COLORS.panel}" stroke="${VIZ_COLORS.high}" stroke-width="2"/>
        <text x="358" y="100" class="viz-pinlabel" fill="${VIZ_COLORS.high}">y=${outv}</text>
      </svg>`;
  }

  vizControls(root, [
    { type: "slider", label: "sel", min: 0, max: 3, step: 1, value: 0,
      fmt: v => `"${Number(v).toString(2).padStart(2, "0")}"`,
      onChange: v => { sel = v; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULE 2 — signals, processes, sequential logic
// ============================================================

/* D flip-flop timing: shows d sampled only on rising edges. */
VIZ_RENDERERS.dff = function (root, cfg) {
  const cycles = 8;
  const d = [0, 1, 1, 0, 0, 1, 0, 1];
  // q updates at each rising edge with the value d had just before it
  const q = [];
  for (let c = 0; c < cycles; c++) q.push(c === 0 ? 0 : d[c - 1]);
  let cursor = -1;

  const chart = document.createElement("div");
  root.appendChild(chart);

  function draw() {
    chart.innerHTML = timingDiagramSVG({
      cycles,
      cursor: cursor >= 0 ? cursor : null,
      signals: [
        { name: "clk", type: "clk" },
        { name: "d",   type: "bit", values: d, color: VIZ_COLORS.warn },
        { name: "q",   type: "bit", values: q, color: VIZ_COLORS.high },
      ],
      marks: cursor >= 0 ? [{ cycle: cursor, label: "rising edge", color: VIZ_COLORS.clk }] : [],
    });
  }

  const loop = vizPlayback(root, {
    intervalMs: 850,
    onTick: () => { cursor = (cursor + 1) % cycles; draw(); },
    onReset: () => { cursor = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

/* Signal vs variable — the module's core lesson, side by side.
   Both processes do the same three assignments; the signal version
   sees the OLD value mid-process, the variable version the new one. */
VIZ_RENDERERS.signalVsVariable = function (root, cfg) {
  const steps = [
    { line: 0, sig: { a: 1, b: 0, c: 0 }, vr: { a: 1, b: 0, c: 0 }, note: "Before the process runs: a=1, b=0, c=0." },
    { line: 1, sig: { a: 1, b: 0, c: 0, pend: "a←2" }, vr: { a: 2, b: 0, c: 0 }, note: "Assign a. The VARIABLE updates immediately; the SIGNAL only schedules the update." },
    { line: 2, sig: { a: 1, b: 1, c: 0, pend: "a←2" }, vr: { a: 2, b: 2, c: 0 }, note: "b := a. Variable reads the NEW a (2). Signal still reads the OLD a (1)." },
    { line: 3, sig: { a: 1, b: 1, c: 1, pend: "a←2" }, vr: { a: 2, b: 2, c: 2 }, note: "c := b. Same divergence carries through." },
    { line: 4, sig: { a: 2, b: 1, c: 1 }, vr: { a: 2, b: 2, c: 2 }, note: "Process suspends — only NOW does the signal's a become 2. Final results differ." },
  ];
  let i = 0;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function cell(label, v, hot) {
    return `<div class="viz-var ${hot ? "hot" : ""}"><span class="viz-var-name">${label}</span><span class="viz-var-val">${v}</span></div>`;
  }

  function draw() {
    const st = steps[i];
    const codeLines = ["-- (initial state)", "a &lt;= 2;   /  a := 2;", "b &lt;= a;   /  b := a;", "c &lt;= b;   /  c := b;", "-- process suspends"];
    wrap.innerHTML = `
      <div class="viz-svc">
        <div class="viz-svc-code">
          ${codeLines.map((l, k) => `<div class="viz-codeline ${k === st.line ? "active" : ""}">${l}</div>`).join("")}
        </div>
        <div class="viz-svc-cols">
          <div class="viz-svc-col">
            <div class="viz-svc-title" style="color:${VIZ_COLORS.warn}">SIGNAL (&lt;=)</div>
            ${cell("a", st.sig.a, st.line === 1)}${cell("b", st.sig.b, st.line === 2)}${cell("c", st.sig.c, st.line === 3)}
            ${st.sig.pend ? `<div class="viz-pending">scheduled: ${st.sig.pend}</div>` : `<div class="viz-pending empty">no pending update</div>`}
          </div>
          <div class="viz-svc-col">
            <div class="viz-svc-title" style="color:${VIZ_COLORS.high}">VARIABLE (:=)</div>
            ${cell("a", st.vr.a, st.line === 1)}${cell("b", st.vr.b, st.line === 2)}${cell("c", st.vr.c, st.line === 3)}
            <div class="viz-pending empty">updates immediately</div>
          </div>
        </div>
      </div>
      <div class="viz-note">${st.note}</div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 1900,
    onTick: () => { i = (i + 1) % steps.length; draw(); },
    onReset: () => { i = 0; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 3 — finite state machines
// ============================================================

/* Interactive FSM: a 4-state sequence detector for "1011".
   Toggle the input bit, press STEP, watch the state move. */
VIZ_RENDERERS.fsm = function (root, cfg) {
  // states positioned around a wide arc
  const states = [
    { id: "S0", label: "S0", x: 70,  y: 70, desc: "nothing matched yet" },
    { id: "S1", label: "S1", x: 200, y: 70, desc: "seen 1" },
    { id: "S2", label: "S2", x: 330, y: 70, desc: "seen 10" },
    { id: "S3", label: "S3", x: 460, y: 70, desc: "seen 101" },
  ];
  // transition table for detecting 1011 (Moore: output high in S3 on the final 1)
  const next = {
    S0: { 0: "S0", 1: "S1" },
    S1: { 0: "S2", 1: "S1" },
    S2: { 0: "S0", 1: "S3" },
    S3: { 0: "S2", 1: "S1" },
  };
  let cur = "S0", inp = 1, lastEdge = null, detected = false;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    let arcs = "";
    states.forEach(s => {
      [0, 1].forEach(bit => {
        const to = next[s.id][bit];
        const from = s, target = states.find(t => t.id === to);
        const active = lastEdge && lastEdge.from === s.id && lastEdge.bit === bit;
        const col = active ? VIZ_COLORS.high : VIZ_COLORS.faint;
        const wdt = active ? 2.4 : 1.2;
        if (from.id === to) {
          arcs += `<path d="M${from.x - 14},${from.y - 24} A20,20 0 1 1 ${from.x + 14},${from.y - 24}"
                     fill="none" stroke="${col}" stroke-width="${wdt}" marker-end="url(#vh)"/>
                   <text x="${from.x}" y="${from.y - 50}" class="viz-edge" text-anchor="middle" fill="${col}">${bit}</text>`;
        } else {
          const dir = target.x > from.x ? 1 : -1;
          const midY = from.y + (dir > 0 ? -46 : 52);
          arcs += `<path d="M${from.x + dir * 26},${from.y} Q${(from.x + target.x) / 2},${midY} ${target.x - dir * 26},${target.y}"
                     fill="none" stroke="${col}" stroke-width="${wdt}" marker-end="url(#vh)"/>
                   <text x="${(from.x + target.x) / 2}" y="${midY + (dir > 0 ? -3 : 13)}" class="viz-edge" text-anchor="middle" fill="${col}">${bit}</text>`;
        }
      });
    });

    const nodes = states.map(s => {
      const active = s.id === cur;
      const isOut = s.id === "S3";
      const col = active ? VIZ_COLORS.high : VIZ_COLORS.dim;
      return `<circle cx="${s.x}" cy="${s.y}" r="25" fill="${active ? "rgba(57,255,159,0.14)" : VIZ_COLORS.raised}"
                stroke="${col}" stroke-width="${active ? 2.6 : 1.4}"/>
              ${isOut ? `<circle cx="${s.x}" cy="${s.y}" r="20" fill="none" stroke="${col}" stroke-width="1"/>` : ""}
              <text x="${s.x}" y="${s.y + 5}" class="viz-statelabel" text-anchor="middle" fill="${col}">${s.label}</text>
              <text x="${s.x}" y="${s.y + 44}" class="viz-statedesc" text-anchor="middle">${s.desc}</text>`;
    }).join("");

    wrap.innerHTML = `
      <svg viewBox="0 0 540 170" class="viz-svg">
        <defs><marker id="vh" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 Z" fill="${VIZ_COLORS.faint}"/></marker></defs>
        ${arcs}${nodes}
      </svg>
      <div class="viz-note">
        Current state: <b style="color:${VIZ_COLORS.high}">${cur}</b> &nbsp;&middot;&nbsp;
        detected output: <b style="color:${detected ? VIZ_COLORS.high : VIZ_COLORS.dim}">${detected ? "1" : "0"}</b>
        ${detected ? ' &mdash; the sequence <code>1011</code> just completed.' : ""}
      </div>`;
  }

  vizControls(root, [
    { type: "toggle", label: "input bit", value: true, onChange: v => { inp = v ? 1 : 0; } },
    { type: "button", label: "STEP › (clock edge)", onClick: () => {
        const from = cur;
        cur = next[cur][inp];
        detected = (from === "S3" && inp === 1) || (from === "S2" && inp === 1 && false);
        // "1011" completes when we were in S3 (seen 101) and read a 1
        detected = (from === "S3" && inp === 1);
        lastEdge = { from, bit: inp };
        draw();
      } },
    { type: "button", label: "↺ RESET", onClick: () => { cur = "S0"; lastEdge = null; detected = false; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULE 4 — testbenches & verification
// ============================================================

/* Who drives what: the single most common early confusion. */
VIZ_RENDERERS.testbenchFlow = function (root, cfg) {
  root.innerHTML = `
    <svg viewBox="0 0 560 250" class="viz-svg">
      <defs><marker id="tbarrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="${VIZ_COLORS.clk}"/></marker>
        <marker id="tbarrow2" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="${VIZ_COLORS.high}"/></marker></defs>

      <rect x="20" y="30" width="180" height="190" rx="8" fill="${VIZ_COLORS.raised}"
            stroke="${VIZ_COLORS.clk}" stroke-width="2"/>
      <text x="110" y="56" class="viz-blocktitle" text-anchor="middle" fill="${VIZ_COLORS.clk}">TESTBENCH</text>
      <text x="110" y="76" class="viz-blocksub" text-anchor="middle">(no ports — top level)</text>
      <text x="36" y="104" class="viz-bullet">• generates clk</text>
      <text x="36" y="126" class="viz-bullet">• drives stimulus</text>
      <text x="36" y="148" class="viz-bullet">• knows expected values</text>
      <text x="36" y="170" class="viz-bullet">• asserts / reports</text>
      <text x="36" y="196" class="viz-bullet" fill="${VIZ_COLORS.warn}">• simulation-only</text>

      <rect x="360" y="70" width="180" height="110" rx="8" fill="${VIZ_COLORS.raised}"
            stroke="${VIZ_COLORS.high}" stroke-width="2"/>
      <text x="450" y="98" class="viz-blocktitle" text-anchor="middle" fill="${VIZ_COLORS.high}">DUT</text>
      <text x="450" y="118" class="viz-blocksub" text-anchor="middle">your design</text>
      <text x="450" y="142" class="viz-blocksub" text-anchor="middle" fill="${VIZ_COLORS.warn}">synthesizable RTL</text>

      <line x1="200" y1="105" x2="352" y2="105" stroke="${VIZ_COLORS.clk}" stroke-width="2" marker-end="url(#tbarrow)"/>
      <text x="276" y="97" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.clk}">clk, inputs</text>

      <line x1="352" y1="152" x2="200" y2="152" stroke="${VIZ_COLORS.high}" stroke-width="2" marker-end="url(#tbarrow2)"/>
      <text x="276" y="170" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.high}">outputs (checked)</text>

      <text x="280" y="238" class="viz-blocksub" text-anchor="middle">
        The testbench is the top level and drives the simulation — the DUT only reacts.
      </text>
    </svg>`;
};

// ============================================================
//  MODULE 5 — fixed-point representation
// ============================================================

/* Click individual bits; see the signed integer and Q-format value update. */
VIZ_RENDERERS.fixedPoint = function (root, cfg) {
  const N = 8;
  let bits = [0, 1, 0, 1, 0, 0, 0, 0];   // MSB first
  let fracBits = 4;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function intVal() {
    // two's complement, MSB is sign
    let v = 0;
    for (let i = 0; i < N; i++) v = (v << 1) | bits[i];
    if (bits[0]) v -= (1 << N);
    return v;
  }

  function draw() {
    const iv = intVal();
    const scaled = iv / Math.pow(2, fracBits);
    const intBits = N - 1 - fracBits;
    const cells = bits.map((b, i) => {
      const weightExp = (N - 1 - i) - fracBits;
      const isSign = i === 0;
      const weight = isSign ? -Math.pow(2, weightExp) : Math.pow(2, weightExp);
      const inFrac = (N - 1 - i) < fracBits;
      return `<div class="viz-bit ${b ? "on" : ""} ${isSign ? "sign" : ""} ${inFrac ? "frac" : ""}" data-i="${i}">
                <span class="viz-bit-v">${b}</span>
                <span class="viz-bit-w">${weight === Math.floor(weight) ? weight : weight.toFixed(weight >= 0.01 ? 3 : 4)}</span>
              </div>`;
    }).join("");

    wrap.innerHTML = `
      <div class="viz-bitrow">${cells}</div>
      <div class="viz-bitlegend">
        <span><i class="sw sign"></i> sign bit (negative weight)</span>
        <span><i class="sw int"></i> integer bits</span>
        <span><i class="sw frac"></i> fractional bits</span>
        <span class="viz-bitpoint">binary point after bit ${intBits + 1}</span>
      </div>
      <div class="viz-fpout">
        <div><span class="viz-fplabel">raw integer</span><span class="viz-fpval">${iv}</span></div>
        <div><span class="viz-fplabel">Q${intBits}.${fracBits} value</span><span class="viz-fpval hot">${scaled.toFixed(fracBits > 0 ? Math.min(fracBits, 4) : 0)}</span></div>
        <div><span class="viz-fplabel">resolution</span><span class="viz-fpval">${(1 / Math.pow(2, fracBits)).toFixed(Math.min(fracBits, 4))}</span></div>
        <div><span class="viz-fplabel">range</span><span class="viz-fpval">${(-Math.pow(2, intBits)).toFixed(2)} … ${(Math.pow(2, intBits) - 1 / Math.pow(2, fracBits)).toFixed(2)}</span></div>
      </div>`;

    wrap.querySelectorAll(".viz-bit").forEach(el => {
      el.onclick = () => { const i = Number(el.dataset.i); bits[i] = bits[i] ? 0 : 1; draw(); };
    });
  }

  vizControls(root, [
    { type: "slider", label: "fractional bits", min: 0, max: 7, step: 1, value: 4,
      fmt: v => `Q${7 - v}.${v}`, onChange: v => { fracBits = v; draw(); } },
    { type: "button", label: "RANDOMISE", onClick: () => { bits = bits.map(() => Math.random() < 0.5 ? 0 : 1); draw(); } },
    { type: "button", label: "CLEAR", onClick: () => { bits = bits.map(() => 0); draw(); } },
  ]);
  draw();
};

/* Saturation vs wraparound, on a number line. */
VIZ_RENDERERS.saturation = function (root, cfg) {
  const W = 5;                       // 5-bit signed: -16..15
  const MAX = Math.pow(2, W - 1) - 1, MIN = -Math.pow(2, W - 1);
  let a = 10, b = 9;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const raw = a + b;
    const wrapped = ((raw - MIN) % (MAX - MIN + 1) + (MAX - MIN + 1)) % (MAX - MIN + 1) + MIN;
    const saturated = Math.max(MIN, Math.min(MAX, raw));
    const overflow = raw > MAX || raw < MIN;

    const w = 520, h = 92, padL = 30, padR = 30;
    const sx = v => padL + (v - MIN) / (MAX - MIN) * (w - padL - padR);
    const tick = v => `<line x1="${sx(v)}" y1="46" x2="${sx(v)}" y2="54" stroke="${VIZ_COLORS.faint}"/>
                       <text x="${sx(v)}" y="68" class="viz-tick" text-anchor="middle">${v}</text>`;

    wrap.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" class="viz-svg">
        <line x1="${padL}" y1="50" x2="${w - padR}" y2="50" stroke="${VIZ_COLORS.dim}" stroke-width="1.5"/>
        ${[MIN, -8, 0, 8, MAX].map(tick).join("")}
        <circle cx="${sx(Math.max(MIN, Math.min(MAX, a)))}" cy="50" r="5" fill="${VIZ_COLORS.clk}"/>
        <text x="${sx(Math.max(MIN, Math.min(MAX, a)))}" y="36" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.clk}">a=${a}</text>
        <circle cx="${sx(saturated)}" cy="50" r="6" fill="${VIZ_COLORS.high}"/>
        <text x="${sx(saturated)}" y="22" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.high}">sat=${saturated}</text>
        ${overflow ? `<circle cx="${sx(wrapped)}" cy="50" r="6" fill="${VIZ_COLORS.bad}"/>
          <text x="${sx(wrapped)}" y="88" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.bad}">wrapped=${wrapped}</text>` : ""}
      </svg>
      <div class="viz-note">
        ${a} + ${b} = <b>${raw}</b>.
        ${overflow
          ? `That doesn't fit in ${W} signed bits (max ${MAX}). Wraparound silently gives
             <b style="color:${VIZ_COLORS.bad}">${wrapped}</b> — the wrong sign entirely.
             Saturation clamps to <b style="color:${VIZ_COLORS.high}">${saturated}</b>, which is at least still the
             largest value it can represent.`
          : `That fits comfortably in ${W} signed bits — both approaches agree. Push the sliders further to force an overflow.`}
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "a", min: MIN, max: MAX, step: 1, value: a, onChange: v => { a = v; draw(); } },
    { type: "slider", label: "b", min: MIN, max: MAX, step: 1, value: b, onChange: v => { b = v; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULE 6 — MAC units & pipelining
// ============================================================

/* The headline visual for this module: unpipelined vs 2-stage pipelined,
   running side by side, so "same throughput, more latency" stops being
   an assertion and becomes something you watch happen. */
VIZ_RENDERERS.pipeline = function (root, cfg) {
  const cycles = 9;
  let t = -1;                       // current cycle (-1 = not started)
  const inputs = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    // Unpipelined: input at cycle c produces its result in the same cycle.
    // Pipelined: stage1 registers at c+1, stage2 (result) appears at c+2.
    const unpipe = [], s1 = [], s2 = [];
    for (let c = 0; c < cycles; c++) {
      unpipe.push(c <= t ? inputs[c] : null);
      s1.push(c >= 1 && c <= t ? inputs[c - 1] : null);
      s2.push(c >= 2 && c <= t ? inputs[c - 2] : null);
    }

    wrap.innerHTML = `
      <div class="viz-pipe-row">
        <div class="viz-pipe-label">UNPIPELINED &mdash; multiply+add in one long cycle</div>
        ${timingDiagramSVG({
          cycles, cursor: t >= 0 ? t : null, cellWidth: 52, labelWidth: 108,
          signals: [
            { name: "input", type: "bus", values: inputs.map((v, c) => c <= t ? v : null), color: VIZ_COLORS.warn },
            { name: "result", type: "bus", values: unpipe, color: VIZ_COLORS.high },
          ],
        })}
      </div>
      <div class="viz-pipe-row">
        <div class="viz-pipe-label">2-STAGE PIPELINED &mdash; same work, split across two shorter cycles</div>
        ${timingDiagramSVG({
          cycles, cursor: t >= 0 ? t : null, cellWidth: 52, labelWidth: 108,
          signals: [
            { name: "input", type: "bus", values: inputs.map((v, c) => c <= t ? v : null), color: VIZ_COLORS.warn },
            { name: "stage1 (×)", type: "bus", values: s1, color: VIZ_COLORS.clk },
            { name: "result (+)", type: "bus", values: s2, color: VIZ_COLORS.high },
          ],
        })}
      </div>
      <div class="viz-note">
        ${t < 0 ? "Press PLAY. Watch input A specifically." :
          t < 2 ? `Cycle ${t}: the pipeline is still <b>filling</b> — inputs have gone in, no result out yet.` :
          `Cycle ${t}: <b>latency</b> — input ${inputs[t]} went in this cycle, but the result appearing now is
           ${inputs[t - 2]} from 2 cycles ago. <b>Throughput</b> — a new result still emerges every single cycle,
           exactly like the unpipelined version. That's the whole trade.`}
      </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 900,
    onTick: () => { t = t + 1 >= cycles ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 7 — FIR filters
// ============================================================

/* Tapped delay line: samples visibly shifting right, each tap multiplied
   by its coefficient, all summed into one output. */
VIZ_RENDERERS.firDelayLine = function (root, cfg) {
  const H = cfg.coeffs || [1, 2, 1];
  const stream = [4, 0, 0, 6, 2, 0, 0, 0, 3, 0, 0, 0];
  const N = H.length;
  let t = -1;
  let taps = new Array(N).fill(0);

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function recompute() {
    taps = new Array(N).fill(0);
    for (let c = 0; c <= t; c++) {
      taps.unshift(stream[c] !== undefined ? stream[c] : 0);
      taps.length = N;
    }
  }

  function draw() {
    recompute();
    const products = taps.map((v, i) => v * H[i]);
    const total = products.reduce((a, b) => a + b, 0);
    const boxW = 74, gap = 26;
    const w = N * boxW + (N - 1) * gap + 150, h = 210;

    let s = `<svg viewBox="0 0 ${w} ${h}" class="viz-svg">
      <defs><marker id="firA" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
        <path d="M0,0 L7,3.5 L0,7 Z" fill="${VIZ_COLORS.dim}"/></marker></defs>
      <text x="14" y="40" class="viz-pinlabel" fill="${VIZ_COLORS.warn}">x[n]</text>`;

    taps.forEach((v, i) => {
      const x = 70 + i * (boxW + gap);
      const hot = v !== 0;
      s += `<rect x="${x}" y="20" width="${boxW}" height="42" rx="4"
              fill="${hot ? "rgba(255,180,84,0.16)" : VIZ_COLORS.raised}"
              stroke="${hot ? VIZ_COLORS.warn : VIZ_COLORS.grid}" stroke-width="${hot ? 2 : 1.2}"/>
            <text x="${x + boxW / 2}" y="${47}" class="viz-tapval" text-anchor="middle"
              fill="${hot ? VIZ_COLORS.warn : VIZ_COLORS.faint}">${v}</text>
            <text x="${x + boxW / 2}" y="${14}" class="viz-tick" text-anchor="middle">x[n-${i}]</text>`;
      if (i < N - 1) {
        s += `<line x1="${x + boxW}" y1="41" x2="${x + boxW + gap - 4}" y2="41"
                stroke="${VIZ_COLORS.dim}" stroke-width="1.4" marker-end="url(#firA)"/>`;
      }
      // multiplier
      s += `<line x1="${x + boxW / 2}" y1="62" x2="${x + boxW / 2}" y2="88" stroke="${VIZ_COLORS.dim}" stroke-width="1.2"/>
            <circle cx="${x + boxW / 2}" cy="100" r="13" fill="${VIZ_COLORS.raised}" stroke="${VIZ_COLORS.clk}" stroke-width="1.6"/>
            <text x="${x + boxW / 2}" y="105" class="viz-op" text-anchor="middle">×</text>
            <text x="${x + boxW / 2 + 24}" y="105" class="viz-edge" fill="${VIZ_COLORS.clk}">h${i}=${H[i]}</text>
            <line x1="${x + boxW / 2}" y1="113" x2="${x + boxW / 2}" y2="140" stroke="${VIZ_COLORS.dim}" stroke-width="1.2"/>
            <text x="${x + boxW / 2}" y="136" class="viz-tapval" text-anchor="middle"
              fill="${products[i] ? VIZ_COLORS.high : VIZ_COLORS.faint}">${products[i]}</text>`;
    });

    const sumY = 158;
    s += `<line x1="${70 + boxW / 2}" y1="${sumY}" x2="${70 + (N - 1) * (boxW + gap) + boxW / 2}" y2="${sumY}"
            stroke="${VIZ_COLORS.dim}" stroke-width="1.4"/>`;
    taps.forEach((_, i) => {
      const x = 70 + i * (boxW + gap) + boxW / 2;
      s += `<line x1="${x}" y1="140" x2="${x}" y2="${sumY}" stroke="${VIZ_COLORS.dim}" stroke-width="1.2"/>`;
    });
    const cx = 70 + (N - 1) * (boxW + gap) + boxW / 2;
    s += `<line x1="${cx}" y1="${sumY}" x2="${cx + 46}" y2="${sumY}" stroke="${VIZ_COLORS.dim}" stroke-width="1.4"/>
          <circle cx="${cx + 62}" cy="${sumY}" r="15" fill="${VIZ_COLORS.raised}" stroke="${VIZ_COLORS.high}" stroke-width="1.8"/>
          <text x="${cx + 62}" y="${sumY + 5}" class="viz-op" text-anchor="middle">Σ</text>
          <text x="${cx + 62}" y="${sumY + 34}" class="viz-tapval" text-anchor="middle" fill="${VIZ_COLORS.high}">y[n]=${total}</text>
        </svg>`;

    wrap.innerHTML = s + `<div class="viz-note">
      ${t < 0 ? `Press PLAY to stream samples in. The input is an <b>impulse</b> sequence — watch the output.` :
        `Cycle ${t}: input <b style="color:${VIZ_COLORS.warn}">${stream[t] !== undefined ? stream[t] : 0}</b>.
         Output y[n] = ${products.join(" + ")} = <b style="color:${VIZ_COLORS.high}">${total}</b>.
         Notice a single impulse of height A produces exactly A×[${H.join(", ")}] on the way out —
         the coefficients themselves. That's the impulse-response check the testbenches use.`}
    </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 950,
    onTick: () => { t = t + 1 >= stream.length ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

/* Interactive impulse response: drag the coefficients, see the response. */
VIZ_RENDERERS.firResponse = function (root, cfg) {
  let H = [1, 2, 3, 2, 1];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const maxH = Math.max(4, ...H.map(Math.abs));
    // crude magnitude response |H(e^jw)| sampled across 0..pi
    const pts = [];
    for (let k = 0; k <= 64; k++) {
      const w = Math.PI * k / 64;
      let re = 0, im = 0;
      H.forEach((h, n) => { re += h * Math.cos(-w * n); im += h * Math.sin(-w * n); });
      pts.push([w / Math.PI, Math.sqrt(re * re + im * im)]);
    }
    const maxMag = Math.max(...pts.map(p => p[1]), 1);

    wrap.innerHTML = `
      <div class="viz-two-up">
        <div>
          <div class="viz-subtitle">Impulse response (= the coefficients)</div>
          ${plotXY({
            width: 330, height: 175, xMin: -0.5, xMax: H.length - 0.5, yMin: -maxH, yMax: maxH,
            xTicks: H.length - 1, yTicks: 4, xLabel: "sample n",
            series: [{ points: H.map((h, i) => [i, h]), mode: "stem", color: VIZ_COLORS.high }],
          })}
        </div>
        <div>
          <div class="viz-subtitle">Magnitude response |H(e<tspan>jω</tspan>)|</div>
          ${plotXY({
            width: 330, height: 175, xMin: 0, xMax: 1, yMin: 0, yMax: maxMag * 1.08,
            xTicks: 2, yTicks: 4, xLabel: "frequency (× π rad/sample)",
            xFmt: v => v === 0 ? "0" : (v === 1 ? "π" : "π/2"),
            yFmt: v => v.toFixed(0),
            series: [{ points: pts, color: VIZ_COLORS.clk }],
          })}
        </div>
      </div>
      <div class="viz-note">
        ${H.every((v, i) => v === H[H.length - 1 - i])
          ? `These coefficients are <b style="color:${VIZ_COLORS.high}">symmetric</b> — this filter has exactly linear phase,
             and could be built with ${Math.ceil(H.length / 2)} multipliers instead of ${H.length} using the pre-adder trick.`
          : `These coefficients are <b style="color:${VIZ_COLORS.warn}">not symmetric</b> — so this filter no longer has
             exactly linear phase, and the symmetric-folding optimisation doesn't apply.`}
      </div>`;
  }

  const controls = H.map((h, i) => ({
    type: "slider", label: `h${i}`, min: -4, max: 6, step: 1, value: h,
    onChange: v => { H[i] = v; draw(); },
  }));
  vizControls(root, controls);
  draw();
};

// ============================================================
//  MODULE 8 — IIR filters & stability
// ============================================================

/* Leaky integrator step response with a live SHIFT slider, plus the
   pole position on the z-plane unit circle. */
VIZ_RENDERERS.iirStability = function (root, cfg) {
  let shift = 3;
  const STEPS = 60, X = 100;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const alpha = 1 / Math.pow(2, shift);
    const pole = 1 - alpha;
    let y = 0;
    const pts = [];
    for (let n = 0; n < STEPS; n++) {
      pts.push([n, y]);
      y = y + (X - y) * alpha;
    }
    // 63% settling point (one time constant)
    let tau = pts.findIndex(p => p[1] >= X * 0.632);
    if (tau < 0) tau = STEPS - 1;

    const R = 66, cxp = 96, cyp = 92;
    const px = cxp + pole * R, py = cyp;

    wrap.innerHTML = `
      <div class="viz-two-up">
        <div>
          <div class="viz-subtitle">Step response &mdash; y converges toward x=100</div>
          ${plotXY({
            width: 340, height: 185, xMin: 0, xMax: STEPS - 1, yMin: 0, yMax: 118,
            xTicks: 4, yTicks: 4, xLabel: "clock cycle",
            series: [
              { points: [[0, X], [STEPS - 1, X]], color: VIZ_COLORS.faint, dash: "4 4", width: 1.2 },
              { points: pts, color: VIZ_COLORS.high },
            ],
          })}
        </div>
        <div>
          <div class="viz-subtitle">Pole position on the z-plane</div>
          <svg viewBox="0 0 196 186" class="viz-svg">
            <circle cx="${cxp}" cy="${cyp}" r="${R}" fill="none" stroke="${VIZ_COLORS.grid}" stroke-width="1.4"/>
            <line x1="${cxp - R - 12}" y1="${cyp}" x2="${cxp + R + 12}" y2="${cyp}" stroke="${VIZ_COLORS.grid}"/>
            <line x1="${cxp}" y1="${cyp - R - 12}" x2="${cxp}" y2="${cyp + R + 12}" stroke="${VIZ_COLORS.grid}"/>
            <text x="${cxp + R + 4}" y="${cyp - 6}" class="viz-tick">Re</text>
            <text x="${cxp + 6}" y="${cyp - R - 4}" class="viz-tick">Im</text>
            <text x="${cxp + R}" y="${cyp + 14}" class="viz-tick" text-anchor="middle">1</text>
            <path d="M${px - 6},${py - 6} L${px + 6},${py + 6} M${px + 6},${py - 6} L${px - 6},${py + 6}"
              stroke="${VIZ_COLORS.high}" stroke-width="2.4"/>
            <text x="${px}" y="${py - 14}" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.high}">
              z=${pole.toFixed(4)}</text>
            <text x="${cxp}" y="176" class="viz-tick" text-anchor="middle">inside the circle ⇒ stable</text>
          </svg>
        </div>
      </div>
      <div class="viz-note">
        With <code>SHIFT=${shift}</code> each cycle moves y by 1/${Math.pow(2, shift)} of the remaining distance, so the
        pole sits at <b style="color:${VIZ_COLORS.high}">z = 1 − 2<sup>−${shift}</sup> = ${pole.toFixed(4)}</b> —
        strictly inside the unit circle, which is exactly <i>why</i> this filter is guaranteed stable.
        It reaches 63% of the target in about <b>${tau}</b> cycles.
        Larger SHIFT pushes the pole closer to z=1: smoother, but slower. At z=1 exactly you'd have Example 2's
        <b style="color:${VIZ_COLORS.bad}">unstable accumulator</b>, which never settles at all.
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "SHIFT", min: 1, max: 7, step: 1, value: shift,
      fmt: v => `${v}  (α=1/${Math.pow(2, v)})`, onChange: v => { shift = v; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULE 9 — CIC filters
// ============================================================

/* Decimation made visible: fast input, slow valid output, with the
   boxcar equivalence spelled out as it happens. */
VIZ_RENDERERS.cicDecimate = function (root, cfg) {
  const R = 4;
  const stream = [1, 2, 3, 4, 5, 6, 7, 8, 2, 2, 2, 2];
  let t = -1;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const inVals = [], integ = [], outVals = [], validVals = [];
    let acc = 0, combPrev = 0, count = 0;
    for (let c = 0; c < stream.length; c++) {
      if (c <= t) {
        acc += stream[c];
        inVals.push(String(stream[c]));
        integ.push(String(acc));
        if (count === R - 1) {
          const o = acc - combPrev;
          combPrev = acc; count = 0;
          outVals.push(String(o)); validVals.push(1);
        } else {
          count++;
          outVals.push(outVals.length ? outVals[outVals.length - 1] : "—");
          validVals.push(0);
        }
      } else {
        inVals.push(null); integ.push(null); outVals.push(null); validVals.push(0);
      }
    }

    const groups = [];
    for (let g = 0; g * R < stream.length; g++) {
      const slice = stream.slice(g * R, g * R + R);
      if ((g * R + R - 1) <= t) groups.push(`${slice.join("+")} = <b>${slice.reduce((a, b) => a + b, 0)}</b>`);
    }

    wrap.innerHTML = timingDiagramSVG({
      cycles: stream.length, cursor: t >= 0 ? t : null, cellWidth: 46, labelWidth: 118,
      signals: [
        { name: "clk (fast)", type: "clk" },
        { name: "x_in", type: "bus", values: inVals, color: VIZ_COLORS.warn },
        { name: "integrator", type: "bus", values: integ, color: VIZ_COLORS.clk },
        { name: "y_out", type: "bus", values: outVals, color: VIZ_COLORS.high },
        { name: "valid_out", type: "bit", values: validVals, color: VIZ_COLORS.high },
      ],
      marks: [3, 7, 11].filter(c => c <= t).map(c => ({ cycle: c, label: "decimate", color: VIZ_COLORS.high })),
    }) + `<div class="viz-note">
      ${t < 0 ? `Press PLAY. Input arrives every cycle; output is only <b>valid</b> once every R=${R} cycles.` :
        `The integrator accumulates every single cycle without bound — on its own that's Module 12's "unstable"
         accumulator. The comb stage subtracts the previous decimated total, which brings it back down.
         ${groups.length ? `Completed outputs so far are just plain sums of ${R} inputs: ${groups.join(" &nbsp;·&nbsp; ")}
         — the <b>boxcar equivalence</b>, exactly as the theory predicts.` : ""}`}
    </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 820,
    onTick: () => { t = t + 1 >= stream.length ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 10 — CORDIC & FFT
// ============================================================

/* Animated CORDIC: watch the vector converge on a target angle through
   successive shrinking micro-rotations. */
VIZ_RENDERERS.cordic = function (root, cfg) {
  let target = 60;                  // degrees
  let stage = 0;
  const MAXSTAGE = 8;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function trace() {
    // rotation mode: drive the angle accumulator toward zero
    let x = 1, y = 0, z = target;
    const pts = [[x, y, z, null]];
    for (let i = 0; i < stage; i++) {
      const d = z >= 0 ? 1 : -1;
      const f = Math.pow(2, -i);
      const nx = x - d * y * f;
      const ny = y + d * x * f;
      z = z - d * (Math.atan(f) * 180 / Math.PI);
      x = nx; y = ny;
      pts.push([x, y, z, d]);
    }
    return pts;
  }

  function draw() {
    const pts = trace();
    const last = pts[pts.length - 1];
    const cx = 150, cy = 150, S = 46;
    const mag = Math.sqrt(last[0] * last[0] + last[1] * last[1]);
    const ang = Math.atan2(last[1], last[0]) * 180 / Math.PI;

    let paths = "";
    pts.forEach((p, i) => {
      const isLast = i === pts.length - 1;
      const col = isLast ? VIZ_COLORS.high : VIZ_COLORS.faint;
      paths += `<line x1="${cx}" y1="${cy}" x2="${cx + p[0] * S}" y2="${cy - p[1] * S}"
                  stroke="${col}" stroke-width="${isLast ? 2.6 : 1}" opacity="${isLast ? 1 : 0.55}"/>`;
    });
    const tx = cx + Math.cos(target * Math.PI / 180) * S * 2.4;
    const ty = cy - Math.sin(target * Math.PI / 180) * S * 2.4;

    wrap.innerHTML = `
      <div class="viz-two-up">
        <svg viewBox="0 0 300 300" class="viz-svg">
          <line x1="20" y1="${cy}" x2="285" y2="${cy}" stroke="${VIZ_COLORS.grid}"/>
          <line x1="${cx}" y1="20" x2="${cx}" y2="285" stroke="${VIZ_COLORS.grid}"/>
          <circle cx="${cx}" cy="${cy}" r="${S}" fill="none" stroke="${VIZ_COLORS.grid}" stroke-dasharray="3 3"/>
          <line x1="${cx}" y1="${cy}" x2="${tx}" y2="${ty}" stroke="${VIZ_COLORS.warn}"
            stroke-width="1.4" stroke-dasharray="5 4"/>
          <text x="${tx}" y="${ty - 8}" class="viz-edge" text-anchor="middle" fill="${VIZ_COLORS.warn}">target ${target}°</text>
          ${paths}
          <circle cx="${cx + last[0] * S}" cy="${cy - last[1] * S}" r="4.5" fill="${VIZ_COLORS.high}"/>
        </svg>
        <div class="viz-cordic-table">
          <div class="viz-subtitle">Iteration state</div>
          <table class="viz-table">
            <tr><th>i</th><th>d</th><th>angle left</th></tr>
            ${pts.slice(1).map((p, i) => `<tr class="${i === pts.length - 2 ? "hot" : ""}">
              <td>${i}</td><td>${p[3] > 0 ? "+1" : "−1"}</td><td>${p[2].toFixed(3)}°</td></tr>`).join("")
              || `<tr><td colspan="3" class="viz-empty">press STEP</td></tr>`}
          </table>
        </div>
      </div>
      <div class="viz-note">
        After <b>${stage}</b> stage${stage === 1 ? "" : "s"}: vector angle is
        <b style="color:${VIZ_COLORS.high}">${ang.toFixed(3)}°</b> vs target ${target}°
        (error ${Math.abs(ang - target).toFixed(3)}°). Magnitude has grown to <b>${mag.toFixed(4)}</b> —
        that's the <b>CORDIC gain</b> converging toward K≈1.647, which real designs correct by pre- or post-scaling.
        Every step used only a shift and an add: no multiplier anywhere.
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "target angle", min: -80, max: 80, step: 5, value: target,
      fmt: v => `${v}°`, onChange: v => { target = v; if (stage > 0) draw(); else draw(); } },
    { type: "button", label: "STEP ›", onClick: () => { stage = Math.min(MAXSTAGE, stage + 1); draw(); } },
    { type: "button", label: "↺ RESET", onClick: () => { stage = 0; draw(); } },
  ]);
  draw();
};

/* Radix-2 FFT butterfly network for N=8 — the structure, made concrete. */
VIZ_RENDERERS.fftButterfly = function (root, cfg) {
  const N = 8, stages = 3;
  const colX = [70, 200, 330, 460];
  const rowY = i => 26 + i * 30;
  let s = `<svg viewBox="0 0 540 280" class="viz-svg">`;

  for (let i = 0; i < N; i++) {
    s += `<text x="46" y="${rowY(i) + 4}" class="viz-tick" text-anchor="end">x[${[0, 4, 2, 6, 1, 5, 3, 7][i]}]</text>`;
    s += `<text x="486" y="${rowY(i) + 4}" class="viz-tick">X[${i}]</text>`;
  }

  for (let st = 0; st < stages; st++) {
    const span = Math.pow(2, st);
    for (let i = 0; i < N; i++) {
      const partner = (Math.floor(i / span) % 2 === 0) ? i + span : i - span;
      const col = (Math.floor(i / span) % 2 === 0) ? VIZ_COLORS.high : VIZ_COLORS.clk;
      s += `<line x1="${colX[st]}" y1="${rowY(i)}" x2="${colX[st + 1]}" y2="${rowY(i)}"
              stroke="${VIZ_COLORS.grid}" stroke-width="1"/>`;
      s += `<line x1="${colX[st]}" y1="${rowY(i)}" x2="${colX[st + 1]}" y2="${rowY(partner)}"
              stroke="${col}" stroke-width="1.1" opacity="0.75"/>`;
    }
    s += `<text x="${(colX[st] + colX[st + 1]) / 2}" y="266" class="viz-tick" text-anchor="middle">stage ${st + 1}</text>`;
  }
  for (let i = 0; i < N; i++) {
    s += `<circle cx="${colX[0]}" cy="${rowY(i)}" r="3" fill="${VIZ_COLORS.dim}"/>
          <circle cx="${colX[3]}" cy="${rowY(i)}" r="3" fill="${VIZ_COLORS.dim}"/>`;
  }
  s += `</svg>`;

  root.innerHTML = s + `<div class="viz-note">
    An 8-point radix-2 FFT: <b>log₂(8) = 3</b> stages of butterflies, each stage doing 4 simple
    2-in/2-out combines. That's 12 butterflies total versus the 64 complex multiply-accumulates a direct DFT
    would need — the whole O(N log N) vs O(N²) saving, visible as structure. Note the inputs are in
    <b>bit-reversed order</b> (x[0], x[4], x[2], x[6]…) so the outputs come out in natural order.
  </div>`;
};

// ============================================================
//  MODULE 11 — clock domain crossing
// ============================================================

/* Two unrelated clocks, a signal crossing between them, and what the
   double-flop actually buys you. */
VIZ_RENDERERS.cdcSync = function (root, cfg) {
  const cycles = 10;
  let t = -1;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const src   = [0, 0, 1, 1, 1, 1, 1, 1, 1, 1];
    const meta  = [0, 0, 0, 1, 1, 1, 1, 1, 1, 1];     // first flop — may be metastable at the transition
    const stage2= [0, 0, 0, 0, 1, 1, 1, 1, 1, 1];     // second flop — clean
    const upto = a => a.map((v, c) => c <= t ? v : 0);

    wrap.innerHTML = timingDiagramSVG({
      cycles, cursor: t >= 0 ? t : null, cellWidth: 50, labelWidth: 132,
      signals: [
        { name: "clk_dst", type: "clk" },
        { name: "async_in", type: "bit", values: upto(src), color: VIZ_COLORS.warn },
        { name: "stage1 (flop 1)", type: "bit", values: upto(meta), color: VIZ_COLORS.bad },
        { name: "stage2 (flop 2)", type: "bit", values: upto(stage2), color: VIZ_COLORS.high },
      ],
      marks: t >= 3 ? [{ cycle: 3, label: "risk window", color: VIZ_COLORS.bad }] : [],
    }) + `<div class="viz-note">
      ${t < 3 ? `Press PLAY. <code>async_in</code> comes from a completely unrelated clock domain — nothing
                 guarantees it changes at a convenient moment.` :
        `At cycle 3 <code>async_in</code> changed close to <code>clk_dst</code>'s edge. In real silicon
         <b style="color:${VIZ_COLORS.bad}">stage1 may go metastable</b> here — briefly sitting between 0 and 1.
         By cycle 4 it has resolved, and <b style="color:${VIZ_COLORS.high}">stage2</b> samples a clean value.
         That extra clock period of settling time is the entire point of the double-flop.
         <b>Important:</b> RTL simulation models flops as ideal, so a waveform like this can never actually
         <i>show</i> metastability — only the structure that protects against it.`}
    </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 850,
    onTick: () => { t = t + 1 >= cycles ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 12 — AXI4-Stream
// ============================================================

/* Click TVALID/TREADY per cycle; transfers light up only where both are
   high. Makes the one-line protocol rule impossible to misread. */
VIZ_RENDERERS.axiHandshake = function (root, cfg) {
  const cycles = 10;
  let tvalid = [0, 1, 1, 1, 1, 0, 1, 1, 1, 0];
  let tready = [1, 1, 0, 0, 1, 1, 1, 0, 1, 1];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const xfer = tvalid.map((v, c) => (v && tready[c]) ? 1 : 0);
    const count = xfer.reduce((a, b) => a + b, 0);
    // data advances only when a transfer happens
    let d = 0;
    const data = xfer.map(x => { const label = "D" + d; if (x) d++; return label; });

    wrap.innerHTML = timingDiagramSVG({
      cycles, cellWidth: 50, labelWidth: 108,
      signals: [
        { name: "clk", type: "clk" },
        { name: "TDATA", type: "bus", values: data, color: VIZ_COLORS.dim },
        { name: "TVALID", type: "bit", values: tvalid, color: VIZ_COLORS.warn },
        { name: "TREADY", type: "bit", values: tready, color: VIZ_COLORS.clk },
        { name: "transfer!", type: "bit", values: xfer, color: VIZ_COLORS.high },
      ],
      marks: xfer.map((x, c) => x ? { cycle: c, label: "✓", color: VIZ_COLORS.high } : null).filter(Boolean),
    }) + `
      <div class="viz-cyclegrid">
        <div class="viz-cyclegrid-label">click to toggle:</div>
        <div class="viz-cyclegrid-row"><span>TVALID</span>${tvalid.map((v, c) =>
          `<button class="viz-cyc ${v ? "on warn" : ""}" data-sig="v" data-c="${c}">${v}</button>`).join("")}</div>
        <div class="viz-cyclegrid-row"><span>TREADY</span>${tready.map((v, c) =>
          `<button class="viz-cyc ${v ? "on clk" : ""}" data-sig="r" data-c="${c}">${v}</button>`).join("")}</div>
      </div>
      <div class="viz-note">
        <b style="color:${VIZ_COLORS.high}">${count}</b> transfer${count === 1 ? "" : "s"} in ${cycles} cycles.
        A transfer happens on exactly the cycles where TVALID <b>and</b> TREADY are both high — that one rule is the
        entire protocol. Notice TDATA holds its value whenever a transfer doesn't complete: backpressure causes
        <b>delay</b>, never data loss or duplication.
      </div>`;

    wrap.querySelectorAll(".viz-cyc").forEach(b => {
      b.onclick = () => {
        const c = Number(b.dataset.c);
        if (b.dataset.sig === "v") tvalid[c] = tvalid[c] ? 0 : 1;
        else tready[c] = tready[c] ? 0 : 1;
        draw();
      };
    });
  }
  draw();
};

// ============================================================
//  MODULE 13 — stimulus generation
// ============================================================

/* DDS: phase wheel spinning, sine trace emerging, increment adjustable. */
VIZ_RENDERERS.dds = function (root, cfg) {
  let inc = 3;                     // phase increment
  const PHASE_BITS = 6;            // 64 phase steps
  const LUT = 16;
  let phase = 0;
  const history = [];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const maxPhase = Math.pow(2, PHASE_BITS);
    const angle = phase / maxPhase * 2 * Math.PI;
    const lutIndex = Math.floor(phase / maxPhase * LUT) % LUT;
    const sample = Math.round(Math.sin(lutIndex / LUT * 2 * Math.PI) * 100);
    const cx = 92, cy = 92, R = 66;

    let ticks = "";
    for (let i = 0; i < LUT; i++) {
      const a = i / LUT * 2 * Math.PI;
      const active = i === lutIndex;
      ticks += `<circle cx="${cx + Math.cos(a) * R}" cy="${cy - Math.sin(a) * R}" r="${active ? 5 : 2.5}"
                  fill="${active ? VIZ_COLORS.high : VIZ_COLORS.faint}"/>`;
    }

    wrap.innerHTML = `
      <div class="viz-two-up">
        <svg viewBox="0 0 190 190" class="viz-svg">
          <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${VIZ_COLORS.grid}" stroke-width="1.4"/>
          ${ticks}
          <line x1="${cx}" y1="${cy}" x2="${cx + Math.cos(angle) * R}" y2="${cy - Math.sin(angle) * R}"
            stroke="${VIZ_COLORS.warn}" stroke-width="2.4"/>
          <circle cx="${cx}" cy="${cy}" r="3" fill="${VIZ_COLORS.warn}"/>
          <text x="${cx}" y="182" class="viz-tick" text-anchor="middle">phase accumulator = ${phase}</text>
        </svg>
        <div>
          <div class="viz-subtitle">Output samples</div>
          ${plotXY({
            width: 330, height: 165, xMin: 0, xMax: 47, yMin: -120, yMax: 120,
            xTicks: 4, yTicks: 4, xLabel: "clock cycle",
            series: [{ points: history.map((v, i) => [i, v]), mode: "line", color: VIZ_COLORS.high }],
          })}
        </div>
      </div>
      <div class="viz-note">
        Increment = <b style="color:${VIZ_COLORS.warn}">${inc}</b> per cycle, accumulator wraps at ${maxPhase}, so one
        full sine cycle takes <b>${(maxPhase / inc).toFixed(1)}</b> clock cycles — i.e.
        F<sub>out</sub> = (${inc} × F<sub>clk</sub>) / ${maxPhase}.
        Raise the increment and the wheel spins faster: <b>higher output frequency, identical hardware</b>.
        Current LUT entry: ${lutIndex} → sample ${sample}.
      </div>`;
  }

  function tick() {
    phase = (phase + inc) % Math.pow(2, PHASE_BITS);
    const lutIndex = Math.floor(phase / Math.pow(2, PHASE_BITS) * LUT) % LUT;
    history.push(Math.round(Math.sin(lutIndex / LUT * 2 * Math.PI) * 100));
    if (history.length > 48) history.shift();
    draw();
  }

  const loop = vizPlayback(root, {
    intervalMs: 110,
    onTick: tick,
    onReset: () => { phase = 0; history.length = 0; draw(); },
    extraControls: [
      { type: "slider", label: "phase increment", min: 1, max: 12, step: 1, value: inc,
        onChange: v => { inc = v; draw(); } },
    ],
  });
  draw();
  return loop.cleanup;
};

/* LFSR: watch it walk all 15 nonzero states and never touch 0000. */
VIZ_RENDERERS.lfsr = function (root, cfg) {
  let state = [1, 0, 0, 0];
  const seen = new Set();
  let steps = 0;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const val = parseInt(state.join(""), 2);
    seen.add(val);
    const fb = state[3] ^ state[0];
    const cells = state.map((b, i) => `
      <div class="viz-lfsr-cell ${b ? "on" : ""}">
        <span class="viz-lfsr-b">${b}</span><span class="viz-lfsr-i">s${3 - i}</span>
      </div>`).join("");

    const grid = [];
    for (let v = 0; v < 16; v++) {
      grid.push(`<div class="viz-lfsr-slot ${v === 0 ? "never" : ""} ${seen.has(v) ? "seen" : ""} ${v === val ? "cur" : ""}">
        ${v.toString(2).padStart(4, "0")}</div>`);
    }

    wrap.innerHTML = `
      <div class="viz-lfsr-row">${cells}
        <div class="viz-lfsr-fb">feedback = s3 XOR s0 = <b>${fb}</b></div>
      </div>
      <div class="viz-subtitle" style="margin-top:14px">All 16 possible states &mdash; ${seen.size} of 15 visited</div>
      <div class="viz-lfsr-grid">${grid.join("")}</div>
      <div class="viz-note">
        Step ${steps}. The greyed <code>0000</code> slot can <b>never</b> be reached: XOR of all zeros is always
        zero, so an LFSR that ever entered it would be stuck there forever — which is exactly why the seed and
        reset value must always be nonzero. A maximal-length 4-bit LFSR visits the other
        <b style="color:${VIZ_COLORS.high}">15</b> states exactly once before repeating.
      </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 520,
    onTick: () => {
      const fb = state[3] ^ state[0];
      state = [fb, state[0], state[1], state[2]];
      steps++;
      draw();
    },
    onReset: () => { state = [1, 0, 0, 0]; seen.clear(); steps = 0; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 14 — QPSK
// ============================================================

/* Click a constellation point (or the bit buttons) and see the mapping,
   the phase, and why Gray coding matters. */
VIZ_RENDERERS.qpsk = function (root, cfg) {
  const MAP = {
    "00": [ 100,  100], "01": [-100,  100],
    "11": [-100, -100], "10": [ 100, -100],
  };
  let bits = "00";

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function neighbours(b) {
    // constellation neighbours = points differing in exactly 1 bit position
    return Object.keys(MAP).filter(k => {
      let diff = 0;
      for (let i = 0; i < 2; i++) if (k[i] !== b[i]) diff++;
      return diff === 1;
    });
  }

  function draw() {
    const [I, Q] = MAP[bits];
    const cx = 150, cy = 150, S = 0.85;
    const nb = neighbours(bits);
    const phase = (Math.atan2(Q, I) * 180 / Math.PI + 360) % 360;

    const pts = Object.entries(MAP).map(([k, [pi, pq]]) => {
      const active = k === bits;
      const isNb = nb.includes(k);
      const col = active ? VIZ_COLORS.high : (isNb ? VIZ_COLORS.warn : VIZ_COLORS.faint);
      return `<circle cx="${cx + pi * S}" cy="${cy - pq * S}" r="${active ? 9 : 6}" fill="${active ? col : VIZ_COLORS.panel}"
                stroke="${col}" stroke-width="2" class="viz-qpsk-pt" data-b="${k}" style="cursor:pointer"/>
              <text x="${cx + pi * S}" y="${cy - pq * S - 16}" class="viz-edge" text-anchor="middle" fill="${col}">"${k}"</text>`;
    }).join("");

    wrap.innerHTML = `
      <div class="viz-two-up">
        <svg viewBox="0 0 300 300" class="viz-svg">
          <line x1="24" y1="${cy}" x2="276" y2="${cy}" stroke="${VIZ_COLORS.grid}"/>
          <line x1="${cx}" y1="24" x2="${cx}" y2="276" stroke="${VIZ_COLORS.grid}"/>
          <text x="272" y="${cy - 8}" class="viz-tick">I</text>
          <text x="${cx + 8}" y="32" class="viz-tick">Q</text>
          <circle cx="${cx}" cy="${cy}" r="${Math.sqrt(2) * 100 * S}" fill="none"
            stroke="${VIZ_COLORS.grid}" stroke-dasharray="4 4"/>
          <line x1="${cx}" y1="${cy}" x2="${cx + I * S}" y2="${cy - Q * S}" stroke="${VIZ_COLORS.high}" stroke-width="2"/>
          ${pts}
        </svg>
        <div>
          <div class="viz-subtitle">Symbol → I/Q</div>
          <table class="viz-table">
            <tr><th>bits</th><th>I</th><th>Q</th><th>phase</th></tr>
            ${Object.entries(MAP).map(([k, [pi, pq]]) => `<tr class="${k === bits ? "hot" : ""}">
              <td>"${k}"</td><td>${pi > 0 ? "+" : ""}${pi}</td><td>${pq > 0 ? "+" : ""}${pq}</td>
              <td>${((Math.atan2(pq, pi) * 180 / Math.PI + 360) % 360).toFixed(0)}°</td></tr>`).join("")}
          </table>
        </div>
      </div>
      <div class="viz-note">
        Sending <b style="color:${VIZ_COLORS.high}">"${bits}"</b> → I=${I}, Q=${Q}, carrier phase ${phase.toFixed(0)}°.
        Its nearest neighbours (<b style="color:${VIZ_COLORS.warn}">${nb.map(n => `"${n}"`).join(" and ")}</b>) each differ
        by exactly <b>one</b> bit — that's Gray coding. If noise pushes the receiver into mistaking this symbol for an
        adjacent one, the error costs 1 wrong bit, not 2. Every point sits the same distance from the origin, so all
        four symbols are transmitted at equal amplitude (constant envelope).
      </div>`;

    wrap.querySelectorAll(".viz-qpsk-pt").forEach(el => {
      el.onclick = () => { bits = el.dataset.b; draw(); };
    });
  }

  vizControls(root, [
    { type: "button", label: "00", onClick: () => { bits = "00"; draw(); } },
    { type: "button", label: "01", onClick: () => { bits = "01"; draw(); } },
    { type: "button", label: "11", onClick: () => { bits = "11"; draw(); } },
    { type: "button", label: "10", onClick: () => { bits = "10"; draw(); } },
  ]);
  draw();
};

/* Pulse shaping: hard symbol jumps vs the FIR-smoothed version. */
VIZ_RENDERERS.pulseShape = function (root, cfg) {
  const H = [1, 2, 1], sym = [100, 100, -100, -100, -100, 100, -100, 100];
  const OS = 4;                                   // samples per symbol
  const raw = [];
  sym.forEach(v => { for (let k = 0; k < OS; k++) raw.push(v); });
  const shaped = raw.map((_, n) => {
    let acc = 0;
    H.forEach((h, k) => { acc += h * (raw[n - k] !== undefined ? raw[n - k] : 0); });
    return acc / H.reduce((a, b) => a + b, 0);
  });

  root.innerHTML = plotXY({
    width: 560, height: 200, xMin: 0, xMax: raw.length - 1, yMin: -130, yMax: 130,
    xTicks: 4, yTicks: 4, xLabel: "sample", 
    series: [
      { points: raw.map((v, i) => [i, v]), color: VIZ_COLORS.faint, width: 1.4, dash: "3 3" },
      { points: shaped.map((v, i) => [i, v]), color: VIZ_COLORS.high, width: 2.2 },
    ],
  }) + `<div class="viz-note">
    <span style="color:${VIZ_COLORS.faint}">Dashed</span>: raw symbols, jumping instantly between +100 and −100.
    <span style="color:${VIZ_COLORS.high}">Solid</span>: the same stream through Module 11's <code>[1,2,1]</code> FIR.
    Those instantaneous edges are what spread energy across many frequencies and spill outside the allocated
    channel — smoothing them is the entire job of pulse shaping. Real systems use a raised-cosine shape chosen to
    also satisfy the Nyquist ISI criterion, but the mechanism is exactly this.
  </div>`;
};

// ============================================================
//  MODULE 15 — resource sharing (capstone)
// ============================================================

/* Parallel vs shared, side by side, cycle by cycle. */
VIZ_RENDERERS.resourceShare = function (root, cfg) {
  const X = [10, 20, 30], H = [1, 2, 1];
  const N = 3;
  let t = -1;                    // -1 idle; 0..N-1 = MAC steps; N = done

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const total = X.reduce((a, x, i) => a + x * H[i], 0);
    let acc = 0;
    for (let i = 0; i <= Math.min(t, N - 1); i++) acc += X[i] * H[i];

    // parallel: all three multipliers busy in the same cycle
    const par = X.map((x, i) => `
      <div class="viz-mulbox ${t >= 0 ? "busy" : ""}">
        <div class="viz-mulop">${x} × ${H[i]}</div>
        <div class="viz-mulres">${t >= 0 ? x * H[i] : "—"}</div>
        <div class="viz-mullab">multiplier ${i + 1}</div>
      </div>`).join("");

    // shared: one multiplier, showing whichever tap it's on this cycle
    const active = t >= 0 && t < N;
    const shared = `
      <div class="viz-mulbox single ${active ? "busy" : ""}">
        <div class="viz-mulop">${active ? `${X[t]} × ${H[t]}` : "idle"}</div>
        <div class="viz-mulres">${active ? X[t] * H[t] : "—"}</div>
        <div class="viz-mullab">the ONE multiplier</div>
      </div>`;

    const stateName = t < 0 ? "S_IDLE" : (t < N ? `S_MAC${t}` : "S_DONE");

    wrap.innerHTML = `
      <div class="viz-compare">
        <div class="viz-compare-col">
          <div class="viz-compare-title" style="color:${VIZ_COLORS.warn}">PARALLEL (Module 11)</div>
          <div class="viz-mulrow">${par}</div>
          <div class="viz-compare-out">y = <b>${t >= 0 ? total : "—"}</b></div>
          <div class="viz-compare-cost">${N} multipliers &middot; <b>1 cycle</b> per result</div>
        </div>
        <div class="viz-compare-col">
          <div class="viz-compare-title" style="color:${VIZ_COLORS.high}">RESOURCE-SHARED (Module 32)</div>
          <div class="viz-mulrow">${shared}</div>
          <div class="viz-fsmstate">FSM state: <b>${stateName}</b> &nbsp;·&nbsp; accumulator: <b>${t >= 0 ? acc : 0}</b></div>
          <div class="viz-compare-out">y = <b>${t >= N ? total : "—"}</b></div>
          <div class="viz-compare-cost"><b>1 multiplier</b> &middot; ${N} cycles per result</div>
        </div>
      </div>
      <div class="viz-note">
        ${t < 0 ? `Press PLAY to run one filter computation on both architectures at once.` :
          t < N ? `Cycle ${t + 1}: the parallel version already has every product. The shared version is on tap
                   <b>${t}</b> only — its mux is routing x${t}/h${t} into the single multiplier, and the accumulator
                   is building the total one term at a time.` :
                  `Done. Identical answer (<b>${total}</b>), identical arithmetic — but one used ${N} multipliers for
                   1 cycle, the other used 1 multiplier for ${N} cycles. That is the whole trade-off this capstone is
                   about, and it's directly visible in Vivado's DSP48 utilization report.`}
      </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 1000,
    onTick: () => { t = t + 1 > N ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 16 — UART communication
// ============================================================

/* Builds a UART frame one bit-period at a time: start bit, 8 data bits
   LSB-first, stop bit — with a receiver-style "decoded so far" readout
   filling in alongside it, one confirmed bit at a time. */
VIZ_RENDERERS.uartFrame = function (root, cfg) {
  let byteVal = cfg.byte !== undefined ? cfg.byte : 0x53;
  let t = -1; // -1 idle; 0=start; 1..8=data bit0..7; 9=stop; 10=done

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function frameBits(b) {
    const bits = [0]; // start bit
    for (let i = 0; i < 8; i++) bits.push((b >> i) & 1);
    bits.push(1); // stop bit
    return bits;
  }
  function roleLabel(i) {
    if (i === 0) return "START";
    if (i === 9) return "STOP";
    return "D" + (i - 1);
  }

  function draw() {
    const bits = frameBits(byteVal);
    const shown = i => i <= t;
    const txVals = bits.map((v, i) => shown(i) ? v : 1); // idles high until revealed
    const roleVals = bits.map((v, i) => shown(i) ? roleLabel(i) : null);

    // decoded-so-far byte: fill in each data bit as its step is reached
    let decoded = 0, decodedBits = 0;
    for (let i = 1; i <= 8; i++) {
      if (shown(i)) { decoded |= (bits[i] << (i - 1)); decodedBits++; }
    }
    const decodedStr = decodedBits === 8
      ? "0x" + decoded.toString(16).toUpperCase().padStart(2, "0")
      : "0b" + Array.from({length:8}, (_, i) => (i < decodedBits ? String((decoded >> i) & 1) : "?")).reverse().join("");

    wrap.innerHTML = timingDiagramSVG({
      cycles: 10, cellWidth: 56, labelWidth: 60, cursor: t >= 0 && t <= 9 ? t : null,
      signals: [
        { name: "tx", type: "bit", values: txVals, color: VIZ_COLORS.high },
        { name: "bit", type: "bus", values: roleVals, color: VIZ_COLORS.dim },
      ],
    }) + `
      <div class="viz-controls" style="margin-top:2px;">
        <span class="viz-readout"><span class="viz-readout-label">byte to send</span>
          <span class="viz-readout-val">0x${(byteVal & 0xFF).toString(16).toUpperCase().padStart(2,"0")}</span></span>
        <span class="viz-readout"><span class="viz-readout-label">decoded so far (receiver)</span>
          <span class="viz-readout-val">${decodedStr}</span></span>
      </div>
      <div class="viz-note">
        ${t < 0 ? `Press PLAY or STEP. The line idles high; the first thing that happens is the start bit.` :
          t === 0 ? `<b>Start bit</b> — the line drops to 0. This is the receiver's cue that a frame begins now.` :
          t <= 8 ? `<b>Data bit ${t - 1}</b> = <b style="color:${VIZ_COLORS.high}">${bits[t]}</b> (bit ${t - 1} of the byte,
                     LSB first). The receiver samples exactly this value at this bit's midpoint.` :
          t === 9 ? `<b>Stop bit</b> — the line returns to 1, confirming the frame ended cleanly.` :
          `Frame complete. Receiver decoded <b style="color:${VIZ_COLORS.high}">${decodedStr}</b> — exactly the byte sent, one bit at a time, no shared clock involved.`}
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "slider", label: "byte value", min: 0, max: 255, step: 1, value: byteVal,
      fmt: v => "0x" + (v & 0xFF).toString(16).toUpperCase().padStart(2, "0"),
      onChange: v => { byteVal = v; t = -1; draw(); } },
  ]);
  const loop = vizPlayback(root, {
    intervalMs: 650,
    onTick: () => { t = t + 1 > 10 ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 17 — GPIO interfacing
// ============================================================

/* Click BOUNCE to flip the raw signal, click HOLD to let a cycle pass
   without changing it. The debounce logic (DEBOUNCE_CYCLES=4) runs live —
   the stability counter resets on every bounce, and clean_out only moves
   once it's been held steady for 4 full cycles. Same generic default as
   ex2_debounce.vhd, so the counter behaviour matches exactly. */
VIZ_RENDERERS.debounceFilter = function (root, cfg) {
  const DEBOUNCE_CYCLES = 4;
  const WINDOW = 14;
  let rawHist = [], cleanHist = [];
  let rawVal = 0, lastSample = 0, counter = 0, cleanVal = 0;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function advance(newRaw) {
    rawVal = newRaw;
    if (rawVal !== lastSample) {
      counter = 0;
    } else if (counter < DEBOUNCE_CYCLES - 1) {
      counter = counter + 1;
    } else {
      cleanVal = rawVal;
    }
    lastSample = rawVal;
    rawHist.push(rawVal);
    cleanHist.push(cleanVal);
    if (rawHist.length > WINDOW) { rawHist.shift(); cleanHist.shift(); }
  }

  function draw() {
    const n = rawHist.length;
    wrap.innerHTML = (n === 0 ? `<div class="viz-note">Click BOUNCE or HOLD to start advancing clock cycles.</div>` :
      timingDiagramSVG({
        cycles: n, cellWidth: 40, labelWidth: 84,
        signals: [
          { name: "noisy_in", type: "bit", values: rawHist, color: VIZ_COLORS.warn },
          { name: "clean_out", type: "bit", values: cleanHist, color: VIZ_COLORS.high },
        ],
      })) + `
      <div class="viz-note">
        stability counter: <b>${counter}</b> / ${DEBOUNCE_CYCLES - 1}
        ${counter === DEBOUNCE_CYCLES - 1 ? ` — <b style="color:${VIZ_COLORS.high}">stable! clean_out now follows.</b>` :
          rawVal !== lastSample ? "" : ` — holding steady, ${DEBOUNCE_CYCLES - 1 - counter} more cycle(s) needed`}
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "button", label: "⚡ BOUNCE (flip)", onClick: () => { advance(rawVal ? 0 : 1); draw(); } },
    { type: "button", label: "▶ HOLD (advance 1 cycle)", onClick: () => { advance(rawVal); draw(); } },
    { type: "button", label: "↺ RESET", onClick: () => { seed(); draw(); } },
  ]);

  // Seed with a representative contact bounce so the panel is meaningful on
  // arrival instead of an empty box saying "click something". This is the
  // classic pattern: a few fast flips as the contacts settle, then a steady
  // level long enough for the filter to accept it -- i.e. exactly the thing
  // the module is teaching, visible before you touch anything.
  function seed() {
    rawHist = []; cleanHist = []; rawVal = 0; lastSample = 0; counter = 0; cleanVal = 0;
    [0, 1, 0, 1, 1, 1, 1, 1].forEach(advance);
  }
  seed();
  draw();
};

// ============================================================
//  MODULE 18 — SPI communication
// ============================================================

/* Toggle CPOL/CPHA independently; the SCLK idle level and the sampling
   edge both move to match, over a fixed 3-bit example transfer. */
VIZ_RENDERERS.spiModes = function (root, cfg) {
  let cpol = 0, cpha = 0;
  const NBITS = 3;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function draw() {
    // columns: [idle][bit0-a][bit0-b][bit1-a][bit1-b][bit2-a][bit2-b][idle]
    const cols = 2 + NBITS * 2;
    const csVals = new Array(cols).fill(0); csVals[0] = 1; csVals[cols - 1] = 1;
    const sclkVals = new Array(cols).fill(cpol);
    const mosiVals = new Array(cols).fill(null);
    for (let b = 0; b < NBITS; b++) {
      const c0 = 1 + b * 2, c1 = c0 + 1;
      sclkVals[c0] = cpol;              // idle level holds through the first half
      sclkVals[c1] = cpol ? 0 : 1;      // the OTHER level for the second half
      mosiVals[c0] = "bit" + b;
      mosiVals[c1] = "bit" + b;
    }
    // sampling edge: CPHA=0 -> leading edge (into the bit's 2nd column);
    // CPHA=1 -> trailing edge (into the FOLLOWING column, next bit or idle)
    const marks = [];
    for (let b = 0; b < NBITS; b++) {
      const c0 = 1 + b * 2;
      const sampleCol = cpha === 0 ? c0 + 1 : c0 + 2;
      marks.push({ cycle: sampleCol, label: "sample", color: VIZ_COLORS.high });
    }

    wrap.innerHTML = timingDiagramSVG({
      cycles: cols, cellWidth: 42, labelWidth: 66,
      signals: [
        { name: "cs_n", type: "bit", values: csVals, color: VIZ_COLORS.dim },
        { name: "sclk", type: "bit", values: sclkVals, color: VIZ_COLORS.clk },
        { name: "mosi", type: "bus", values: mosiVals, color: VIZ_COLORS.high },
      ],
      marks,
    }) + `
      <div class="viz-note">
        Mode <b>${cpol * 2 + cpha}</b> (CPOL=${cpol}, CPHA=${cpha}): SCLK idles
        <b>${cpol ? "HIGH" : "LOW"}</b>, and each bit is sampled on the
        <b>${cpha ? "TRAILING (2nd)" : "LEADING (1st)"}</b> edge of its period — marked
        <b style="color:${VIZ_COLORS.high}">sample</b> above. This module's examples fix Mode 0
        (CPOL=0, CPHA=0): idle low, sample on the leading (rising) edge.
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "toggle", label: "CPOL", value: false, onChange: v => { cpol = v ? 1 : 0; draw(); } },
    { type: "toggle", label: "CPHA", value: false, onChange: v => { cpha = v ? 1 : 0; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULE 19 — I2C communication
// ============================================================

/* Steps through a full transaction: START, 3 representative address bits,
   ACK, STOP — highlighting exactly where SDA is allowed to move relative
   to SCL, and the two deliberate exceptions that frame the transaction. */
VIZ_RENDERERS.i2cStartStop = function (root, cfg) {
  const NBITS = 3;
  const bits = [1, 0, 1]; // representative address bits shown, MSB-first
  // phase layout: 0=idle, 1=START, 2=scl-drops, then per-bit [low,high]*NBITS,
  // then ack [low,high], then stop, then idle
  const totalPhases = 3 + NBITS * 2 + 2 + 2;
  let t = -1;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function build(upTo) {
    const sdaVals = [], sclVals = [], labelVals = [];
    const push = (sda, scl, label) => { sdaVals.push(sda); sclVals.push(scl); labelVals.push(label); };

    push(1, 1, null);                      // 0: idle
    push(0, 1, "START");                   // 1: START condition
    push(0, 0, null);                      // 2: scl drops, bus active
    for (let b = 0; b < NBITS; b++) {
      push(bits[b], 0, "bit" + b);          // low half: data settles
      push(bits[b], 1, "bit" + b);          // high half: sampled
    }
    push(null, 0, null);                    // ack: released (no driver — shown blank)
    push(0, 1, "ACK");                      // ack sampled: '0' = acknowledged
    push(1, 1, "STOP");                     // STOP condition (sda rises, scl still high)
    push(1, 1, null);                       // idle again

    const n = Math.min(upTo + 1, sdaVals.length);
    return {
      sda: sdaVals.slice(0, n).map(v => v === null ? 1 : v),
      scl: sclVals.slice(0, n),
      label: labelVals.slice(0, n),
      n,
    };
  }

  function draw() {
    const { sda, scl, label, n } = build(t < 0 ? -1 : t);
    const marks = [];
    label.forEach((l, i) => { if (l) marks.push({ cycle: i, label: l, color: VIZ_COLORS.warn }); });

    wrap.innerHTML = (n === 0 ? `<div class="viz-note">Press PLAY or STEP to begin the transaction.</div>` :
      timingDiagramSVG({
        cycles: n, cellWidth: 46, labelWidth: 50,
        signals: [
          { name: "sda", type: "bit", values: sda, color: VIZ_COLORS.high },
          { name: "scl", type: "bit", values: scl, color: VIZ_COLORS.clk },
        ],
        marks,
      })) + `
      <div class="viz-note">
        ${t < 0 ? `The bus idles with both lines released high.` :
          t === 1 ? `<b>START</b> — sda falls while scl is still high. Everywhere else in this
                     transaction, sda is only allowed to change while scl is LOW — this is the deliberate exception.` :
          t === 2 ? `scl drops low — the bus is now active and ready to clock bits.` :
          t < 3 + NBITS * 2 && t % 2 === 1 ? `Bit settles on sda while scl is low.` :
          t < 3 + NBITS * 2 ? `scl rises — this bit is sampled now, while it's held stable.` :
          t === 3 + NBITS * 2 ? `The sender releases sda entirely for the ACK bit — direction reverses for one bit only.` :
          t === 4 + NBITS * 2 ? `<b>ACK</b> — sda reads back '0': something pulled it low. A NACK would leave it '1'.` :
          t === 5 + NBITS * 2 ? `<b>STOP</b> — sda rises while scl is still high. The other deliberate exception — the transaction is complete.` :
          `Bus idle again, both lines released high, ready for the next transaction.`}
      </div>`;
  }

  const loop = vizPlayback(root, {
    intervalMs: 750,
    onTick: () => { t = t + 1 >= totalPhases ? -1 : t + 1; draw(); },
    onReset: () => { t = -1; draw(); },
  });
  // Open on the completed transaction rather than an empty box. Every other
  // visual in this file shows something on arrival; this one used to start
  // at t = -1 and render nothing but "press PLAY", so a reader scrolling
  // through the module saw a blank panel and no reason to press anything.
  // PLAY still steps from the start, since onTick wraps back round to -1.
  t = totalPhases - 1;
  draw();
  return loop.cleanup;
};

// ============================================================
//  MODULE 20 — PWM generation
// ============================================================

/* Drag duty and period; the waveform and the resulting average both
   update live — the average is exactly what a motor or LED would respond to. */
VIZ_RENDERERS.pwmDutyCycle = function (root, cfg) {
  let period = 16;
  let dutyPct = 40;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function draw() {
    const duty = Math.round((dutyPct / 100) * period);
    const cycles = period * 2; // show 2 full periods
    const values = Array.from({ length: cycles }, (_, i) => ((i % period) < duty) ? 1 : 0);

    const barWidth = 300;
    const filled = Math.round((duty / period) * barWidth);

    wrap.innerHTML = timingDiagramSVG({
      cycles, cellWidth: Math.max(10, Math.min(28, 420 / cycles)), labelWidth: 64,
      signals: [{ name: "pwm_out", type: "bit", values, color: VIZ_COLORS.high }],
    }) + `
      <div class="viz-controls" style="margin-top:6px; flex-direction:column; align-items:flex-start; gap:4px;">
        <span class="viz-readout-label">average value (what a motor/LED/filter actually sees)</span>
        <svg viewBox="0 0 ${barWidth} 22" style="width:${barWidth}px; height:22px;">
          <rect x="0" y="2" width="${barWidth}" height="18" fill="${VIZ_COLORS.panel}" stroke="${VIZ_COLORS.grid}"/>
          <rect x="0" y="2" width="${filled}" height="18" fill="${VIZ_COLORS.high}" opacity="0.75"/>
        </svg>
      </div>
      <div class="viz-note">
        duty = <b>${duty}</b>/<b>${period}</b> (${(100 * duty / period).toFixed(1)}%)${
          Math.abs(100 * duty / period - dutyPct) > 0.05
            ? ` &middot; you asked for ${dutyPct}%, and ${period} steps cannot express it`
            : ""} &middot; resolution = <b>${period}</b> distinct steps.
        Raise the period slider for finer resolution — notice the waveform gets slower to compensate; that's the
        frequency/resolution trade-off Section 30.3 describes, not just an implementation quirk.
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "slider", label: "duty %", min: 0, max: 100, step: 5, value: dutyPct,
      fmt: v => v + "%", onChange: v => { dutyPct = v; draw(); } },
    { type: "slider", label: "period", min: 4, max: 32, step: 1, value: period,
      fmt: v => v, onChange: v => { period = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   fifoPointers — why equal pointers mean both full and empty.

   The module can assert that sentence; this makes you watch it happen.
   Fill the ring and the write pointer lands back on the read pointer.
   Drain it and they land together again. Same picture, opposite
   meaning, and the count is the only thing telling them apart.
   ============================================================ */
VIZ_RENDERERS.fifoPointers = function (root, cfg) {
  const DEPTH = (cfg && cfg.depth) || 8;
  let mem, wr, rd, cnt, dout, note;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function reset() {
    mem = new Array(DEPTH).fill(null);
    wr = 0; rd = 0; cnt = 0; dout = null;
    note = "Empty. Both pointers sit at slot 0.";
  }

  // Deliberately mirrors the coursework's intended logic, including the
  // dropped write and the single count decision -- so what you see here
  // is what a correct FIFO does, not a convenient cartoon.
  function step(doWrite, doRead) {
    const w = doWrite && cnt !== DEPTH;
    const r = doRead && cnt !== 0;
    const parts = [];
    if (doWrite && !w) parts.push("write DROPPED — full");
    if (doRead && !r) parts.push("read ignored — empty");
    if (w) { mem[wr] = nextVal(); wr = (wr + 1) % DEPTH; }
    if (r) { dout = mem[rd]; mem[rd] = null; rd = (rd + 1) % DEPTH; }
    if (w && !r) cnt++;
    else if (r && !w) cnt--;
    if (w && r) parts.push("wrote and read on the same edge — count unchanged");
    else if (w) parts.push("wrote " + mem[(wr - 1 + DEPTH) % DEPTH]);
    else if (r) parts.push("read " + dout);
    if (cnt === DEPTH) parts.push("FULL");
    if (cnt === 0) parts.push("EMPTY");
    note = parts.join(" · ") || "nothing happened";
  }

  let counter = 0;
  function nextVal() { counter = (counter % 99) + 1; return counter; }

  function draw() {
    const R = 78, CX = 150, CY = 100, cell = 26;
    const cells = mem.map((v, i) => {
      const a = (2 * Math.PI * i) / DEPTH - Math.PI / 2;
      const x = CX + R * Math.cos(a), y = CY + R * Math.sin(a);
      const occupied = v !== null;
      return `<rect x="${x - cell / 2}" y="${y - cell / 2}" width="${cell}" height="${cell}" rx="3"
        fill="${occupied ? "rgba(57,255,159,0.18)" : VIZ_COLORS.panel}"
        stroke="${occupied ? VIZ_COLORS.high : VIZ_COLORS.grid}" stroke-width="1.2"/>
      <text x="${x}" y="${y + 4}" text-anchor="middle" font-family="ui-monospace,monospace"
        font-size="11" fill="${occupied ? VIZ_COLORS.high : VIZ_COLORS.faint}">${occupied ? v : "·"}</text>`;
    }).join("");

    function ptr(idx, colour, label, out) {
      const a = (2 * Math.PI * idx) / DEPTH - Math.PI / 2;
      const rr = out ? R + 30 : R - 30;
      const x = CX + rr * Math.cos(a), y = CY + rr * Math.sin(a);
      return `<text x="${x}" y="${y + 4}" text-anchor="middle" font-family="ui-monospace,monospace"
        font-size="10" fill="${colour}">${label}</text>`;
    }

    const together = wr === rd;
    wrap.innerHTML = `
      <svg viewBox="0 0 300 200" style="display:block;width:100%;max-width:320px;margin:0 auto">
        <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${VIZ_COLORS.grid}" stroke-width="1"/>
        ${cells}
        ${ptr(wr, VIZ_COLORS.warn, "wr", false)}
        ${ptr(rd, VIZ_COLORS.clk, "rd", true)}
        <text x="${CX}" y="${CY - 4}" text-anchor="middle" font-family="ui-monospace,monospace"
          font-size="15" fill="${VIZ_COLORS.text}">${cnt}/${DEPTH}</text>
        <text x="${CX}" y="${CY + 12}" text-anchor="middle" font-family="ui-monospace,monospace"
          font-size="9" fill="${VIZ_COLORS.dim}">count</text>
      </svg>
      <div class="viz-note">
        ${esc(note)}
        ${together ? `<br><b style="color:${VIZ_COLORS.warn}">wr = rd = ${wr}</b> —
          the pointers are in the same place, and only the count says whether that means
          <b>${cnt === 0 ? "empty" : "full"}</b>.` : ""}
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "button", label: "WRITE", onClick: () => { step(true, false); draw(); } },
    { type: "button", label: "READ", onClick: () => { step(false, true); draw(); } },
    { type: "button", label: "WRITE + READ (same edge)", onClick: () => { step(true, true); draw(); } },
    { type: "button", label: "↺ RESET", onClick: () => { reset(); counter = 0; draw(); } },
  ]);

  reset();
  draw();
};

/* ============================================================
   lutExplorer — a 4-input LUT is sixteen bits of configuration.

   Click any row to flip its output bit and watch INIT change. Pick a
   named function and watch the sixteen bits appear. The claim the
   module makes -- that all combinational logic on an FPGA is truth
   tables in configuration memory -- becomes something you operate
   rather than something you are told.
   ============================================================ */
VIZ_RENDERERS.lutExplorer = function (root, cfg) {
  const PRESETS = [
    { name: "(a AND b) OR (c XOR d)", f: (a, b, c, d) => (a & b) | (c ^ d) },
    { name: "a XOR b XOR c  (adder sum)", f: (a, b, c) => a ^ b ^ c },
    { name: "majority(a,b,c)  (adder carry)", f: (a, b, c) => (a & b) | (b & c) | (a & c) },
    { name: "2:1 mux  (d selects)", f: (a, b, c, d) => (d ? b : a) },
    { name: "all zero", f: () => 0 },
  ];
  let bits = new Array(16).fill(0);
  let inputs = 0;                       // currently highlighted row

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function load(p) {
    for (let i = 0; i < 16; i++) {
      const a = i & 1, b = (i >> 1) & 1, c = (i >> 2) & 1, d = (i >> 3) & 1;
      bits[i] = p.f(a, b, c, d) ? 1 : 0;
    }
  }

  function initValue() {
    let v = 0;
    for (let i = 0; i < 16; i++) if (bits[i]) v |= (1 << i);
    return v;
  }

  function draw() {
    const v = initValue();
    const rows = bits.map((bit, i) => {
      const a = i & 1, b = (i >> 1) & 1, c = (i >> 2) & 1, d = (i >> 3) & 1;
      const on = i === inputs;
      return `<tr data-i="${i}" style="cursor:pointer;background:${on ? "rgba(79,184,255,0.14)" : "transparent"}">
        <td style="color:${VIZ_COLORS.faint}">${i}</td>
        <td>${d}</td><td>${c}</td><td>${b}</td><td>${a}</td>
        <td style="color:${bit ? VIZ_COLORS.high : VIZ_COLORS.faint};font-weight:600">${bit}</td>
      </tr>`;
    }).join("");

    wrap.innerHTML = `
      <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start">
        <table style="border-collapse:collapse;font-family:ui-monospace,monospace;font-size:11px">
          <thead><tr style="color:${VIZ_COLORS.dim}">
            <th style="padding:2px 6px">#</th><th style="padding:2px 6px">d</th>
            <th style="padding:2px 6px">c</th><th style="padding:2px 6px">b</th>
            <th style="padding:2px 6px">a</th><th style="padding:2px 6px">out</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="flex:1;min-width:220px">
          <div class="viz-note">
            <b style="color:${VIZ_COLORS.high}">INIT = 0x${v.toString(16).toUpperCase().padStart(4, "0")}</b>
            &nbsp; (${v})<br>
            <span style="font-family:ui-monospace,monospace;color:${VIZ_COLORS.dim}">
              ${v.toString(2).padStart(16, "0")}
            </span>
          </div>
          <div class="viz-note">
            Sixteen bits. That is the entire configuration of this piece of logic —
            no gates are built, and nothing about the function exists anywhere else
            on the chip. Click a row to flip its output and watch INIT change.
          </div>
        </div>
      </div>`;

    wrap.querySelectorAll("tr[data-i]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const i = Number(tr.getAttribute("data-i"));
        inputs = i;
        bits[i] = bits[i] ? 0 : 1;
        draw();
      });
    });
  }

  vizControls(ctrlWrap, PRESETS.map((p) => ({
    type: "button", label: p.name,
    onClick: () => { load(p); draw(); },
  })));

  load(PRESETS[0]);
  draw();
};

/* ============================================================
   fpgaFabric — what is actually on the die.

   Not to scale and not any specific part, but the SHAPE is real:
   columns of logic interrupted by columns of block RAM and DSP, I/O
   around the edge in banks, and the whole thing divided into clock
   regions. Hover a region to see what it is for.
   ============================================================ */
VIZ_RENDERERS.fpgaFabric = function (root, cfg) {
  const COLS = 24, ROWS = 12;
  // Column type by index: mostly CLB, with BRAM and DSP columns.
  const colType = (c) =>
    c % 8 === 3 ? "bram" : c % 8 === 6 ? "dsp" : "clb";
  const NAMES = {
    clb:  ["CLB — configurable logic block",
           "Slices of LUTs and flip-flops. Everything you write that isn't memory or a multiplier ends up here. The bulk of the die."],
    bram: ["Block RAM column",
           "Dedicated memory, typically 36 kbit each, arranged in columns. Module 7's synchronous RAM lands here — if the tool recognises the shape you wrote."],
    dsp:  ["DSP column",
           "Hard multiply-accumulate blocks. Module 10's MAC and Module 11's filter taps use these. Far faster and smaller than a multiplier built from LUTs."],
    io:   ["I/O bank",
           "Pins are grouped into banks, and every pin in a bank shares one supply voltage. That is why a bank can't mix 1.8 V and 3.3 V signalling — a constraint that shapes real board design."],
    clk:  ["Clock region",
           "The die is divided into regions, each with its own low-skew clock distribution. A clock crossing regions costs skew; a design using more distinct clocks than a region has buffers simply will not place."],
  };

  let hovered = "clb";
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const W = 620, H = 300, PAD = 26;
    const cw = (W - 2 * PAD) / COLS, ch = (H - 2 * PAD) / ROWS;
    let cells = "";
    for (let c = 0; c < COLS; c++) {
      const t = colType(c);
      const fill = t === "bram" ? "rgba(79,184,255,0.22)"
                 : t === "dsp"  ? "rgba(181,123,255,0.22)"
                 : "rgba(57,255,159,0.10)";
      const stroke = t === "bram" ? VIZ_COLORS.clk
                   : t === "dsp"  ? VIZ_COLORS.stretch
                   : VIZ_COLORS.grid;
      for (let r = 0; r < ROWS; r++) {
        cells += `<rect data-t="${t}" x="${PAD + c * cw + 0.5}" y="${PAD + r * ch + 0.5}"
          width="${cw - 1}" height="${ch - 1}" fill="${fill}" stroke="${stroke}"
          stroke-width="0.5" style="cursor:pointer"/>`;
      }
    }
    // Clock region boundaries: horizontal bands.
    let regions = "";
    for (let k = 1; k < 3; k++) {
      const y = PAD + (ROWS / 3) * k * ch;
      regions += `<line data-t="clk" x1="${PAD}" y1="${y}" x2="${W - PAD}" y2="${y}"
        stroke="${VIZ_COLORS.warn}" stroke-width="1.5" stroke-dasharray="6 4" style="cursor:pointer"/>`;
    }
    // I/O banks around the edge.
    let io = "";
    for (let k = 0; k < 4; k++) {
      const x = PAD + k * ((W - 2 * PAD) / 4);
      io += `<rect data-t="io" x="${x + 2}" y="6" width="${(W - 2 * PAD) / 4 - 4}" height="14"
        fill="rgba(255,180,84,0.18)" stroke="${VIZ_COLORS.warn}" stroke-width="0.8" style="cursor:pointer"/>`;
      io += `<rect data-t="io" x="${x + 2}" y="${H - 20}" width="${(W - 2 * PAD) / 4 - 4}" height="14"
        fill="rgba(255,180,84,0.18)" stroke="${VIZ_COLORS.warn}" stroke-width="0.8" style="cursor:pointer"/>`;
    }

    const [title, body] = NAMES[hovered];
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%">
        ${cells}${regions}${io}
      </svg>
      <div class="viz-note"><b style="color:${VIZ_COLORS.high}">${esc(title)}</b><br>${esc(body)}</div>
      <div class="viz-note" style="color:${VIZ_COLORS.dim}">
        Hover or tap any part of the die. Not to scale, and not a specific device —
        but the arrangement is real: logic in bulk, memory and multipliers in columns,
        pins in banks around the edge, and clock regions cutting across all of it.
      </div>`;

    wrap.querySelectorAll("[data-t]").forEach((el) => {
      const set = () => { hovered = el.getAttribute("data-t"); draw(); };
      el.addEventListener("mouseenter", set);
      el.addEventListener("click", set);
    });
  }

  draw();
};

/* ============================================================
   timingSlack — where the number in a timing report comes from.

   Drag the logic delay and the clock period and watch slack go
   negative. Static timing analysis is one subtraction, done for every
   path in the design; seeing it as a subtraction rather than a verdict
   makes a timing report readable.
   ============================================================ */
VIZ_RENDERERS.timingSlack = function (cfg_root, cfg) {
  const root = cfg_root;
  let period = 10.0;      // ns
  let logic = 6.0;        // ns of combinational delay
  let routing = 1.5;      // ns
  const CLK_Q = 0.4, SETUP = 0.2;

  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const ctrlWrap = document.createElement("div");
  root.appendChild(ctrlWrap);

  function draw() {
    const arrival = CLK_Q + logic + routing;      // data ready at
    const required = period - SETUP;              // must be ready by
    const slack = required - arrival;
    const met = slack >= 0;

    const W = 620, H = 150, L = 90, R = 20;
    const scale = (W - L - R) / Math.max(period, arrival) * 0.92;
    const x = (t) => L + t * scale;
    const bar = (t0, t1, y, colour, label) => `
      <rect x="${x(t0)}" y="${y}" width="${Math.max(1, (t1 - t0) * scale)}" height="16"
            fill="${colour}" opacity="0.75" rx="2"/>
      <text x="${x(t0) + 4}" y="${y + 12}" font-family="ui-monospace,monospace"
            font-size="9" fill="${VIZ_COLORS.panel}">${label}</text>`;

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%">
        <line x1="${x(0)}" y1="18" x2="${x(0)}" y2="${H - 24}"
              stroke="${VIZ_COLORS.high}" stroke-width="1.5"/>
        <text x="${x(0)}" y="12" font-family="ui-monospace,monospace" font-size="9"
              fill="${VIZ_COLORS.high}" text-anchor="middle">launch edge</text>

        <line x1="${x(period)}" y1="18" x2="${x(period)}" y2="${H - 24}"
              stroke="${VIZ_COLORS.high}" stroke-width="1.5"/>
        <text x="${x(period)}" y="12" font-family="ui-monospace,monospace" font-size="9"
              fill="${VIZ_COLORS.high}" text-anchor="middle">capture edge</text>

        <text x="8" y="42" font-family="ui-monospace,monospace" font-size="10"
              fill="${VIZ_COLORS.dim}">data path</text>
        ${bar(0, CLK_Q, 32, VIZ_COLORS.dim, "clk→Q")}
        ${bar(CLK_Q, CLK_Q + logic, 32, VIZ_COLORS.clk, "logic " + logic.toFixed(1))}
        ${bar(CLK_Q + logic, arrival, 32, VIZ_COLORS.stretch, "route")}

        <text x="8" y="76" font-family="ui-monospace,monospace" font-size="10"
              fill="${VIZ_COLORS.dim}">required</text>
        ${bar(0, required, 66, "rgba(57,255,159,0.25)", "")}
        <line x1="${x(required)}" y1="60" x2="${x(required)}" y2="90"
              stroke="${VIZ_COLORS.warn}" stroke-width="1.2" stroke-dasharray="3 2"/>
        <text x="${x(required)}" y="100" font-family="ui-monospace,monospace" font-size="9"
              fill="${VIZ_COLORS.warn}" text-anchor="middle">setup</text>

        <line x1="${x(Math.min(arrival, required))}" y1="118"
              x2="${x(Math.max(arrival, required))}" y2="118"
              stroke="${met ? VIZ_COLORS.high : VIZ_COLORS.bad}" stroke-width="3"/>
        <text x="${x((arrival + required) / 2)}" y="134"
              font-family="ui-monospace,monospace" font-size="10"
              fill="${met ? VIZ_COLORS.high : VIZ_COLORS.bad}" text-anchor="middle">
          slack ${slack >= 0 ? "+" : ""}${slack.toFixed(2)} ns
        </text>
      </svg>
      <div class="viz-note">
        <b style="color:${met ? VIZ_COLORS.high : VIZ_COLORS.bad}">
          ${met ? "MET" : "VIOLATED"}
        </b>
        &nbsp; required (${required.toFixed(2)}) &minus; arrival (${arrival.toFixed(2)})
        = <b>${slack >= 0 ? "+" : ""}${slack.toFixed(2)} ns</b>.
        ${met
          ? "Positive slack is the margin you have. A report showing +0.02 ns has met timing and is telling you not to add anything."
          : "Negative slack is what &quot;failing timing&quot; means. The fix is fewer levels of logic between registers — which is pipelining."}
      </div>
      <div class="viz-note" style="color:${VIZ_COLORS.dim}">
        The tool does this subtraction for every path in the design and reports the
        worst one. That is the whole of static timing analysis: no simulation, no
        stimulus, just arithmetic on delays.
      </div>`;
  }

  vizControls(ctrlWrap, [
    { type: "slider", label: "clock period (ns)", min: 4, max: 20, step: 0.5, value: period,
      onChange: (v) => { period = Number(v); draw(); } },
    { type: "slider", label: "logic delay (ns)", min: 0.5, max: 16, step: 0.5, value: logic,
      onChange: (v) => { logic = Number(v); draw(); } },
    { type: "slider", label: "routing (ns)", min: 0, max: 6, step: 0.5, value: routing,
      onChange: (v) => { routing = Number(v); draw(); } },
  ]);

  draw();
};

/* ============================================================
   buildFlow — the four stages, and what each one decides.
   ============================================================ */
VIZ_RENDERERS.buildFlow = function (root, cfg) {
  const STAGES = [
    ["RTL", "Your VHDL. Behaviour, no device in sight — this is everything the course has written so far.",
     "nothing yet"],
    ["Synthesis", "Works out what logic your description implies and maps it onto LUTs, flip-flops, block RAMs and DSP blocks. Decides WHAT is needed, not where it goes.",
     "a netlist of device primitives"],
    ["Implementation", "Placement chooses which physical LUT and which physical block RAM. Routing chooses which wires connect them. This is where delay is actually decided.",
     "a placed and routed design, and real timing numbers"],
    ["Bitstream", "The configuration data itself: LUT contents, routing switches, block RAM initial values. Loaded into the device at power-up.",
     "a .bit file"],
  ];
  let sel = 0;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const W = 620, H = 90, boxW = 128, gap = (W - 4 * boxW) / 3;
    let boxes = "";
    STAGES.forEach((s, i) => {
      const x = i * (boxW + gap);
      const on = i === sel;
      boxes += `
        <rect data-i="${i}" x="${x}" y="20" width="${boxW}" height="42" rx="4"
              fill="${on ? "rgba(57,255,159,0.18)" : VIZ_COLORS.panel}"
              stroke="${on ? VIZ_COLORS.high : VIZ_COLORS.grid}" stroke-width="1.4"
              style="cursor:pointer"/>
        <text data-i="${i}" x="${x + boxW / 2}" y="46" text-anchor="middle"
              font-family="ui-monospace,monospace" font-size="11"
              fill="${on ? VIZ_COLORS.high : VIZ_COLORS.text}" style="cursor:pointer">${s[0]}</text>`;
      if (i < 3) {
        boxes += `<path d="M${x + boxW + 4},41 L${x + boxW + gap - 4},41"
          stroke="${VIZ_COLORS.faint}" stroke-width="1.2" marker-end="url(#bfArrow)"/>`;
      }
    });

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%">
        <defs><marker id="bfArrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="${VIZ_COLORS.faint}"/>
        </marker></defs>
        ${boxes}
      </svg>
      <div class="viz-note">
        <b style="color:${VIZ_COLORS.high}">${esc(STAGES[sel][0])}</b> — ${esc(STAGES[sel][1])}
        <br><span style="color:${VIZ_COLORS.dim}">produces: ${esc(STAGES[sel][2])}</span>
      </div>`;

    wrap.querySelectorAll("[data-i]").forEach((el) => {
      el.addEventListener("click", () => { sel = Number(el.getAttribute("data-i")); draw(); });
    });
  }

  draw();
};

// ============================================================
//  MODULE 5 (late addition) — rounding modes
// ============================================================

/* Truncation bias was asserted in prose for the whole life of this course.
   This computes it. The three means at the bottom are exact — swept over
   every representable input, not sampled — which is the difference
   between "introduces a small systematic downward bias" and "-0.4688". */
VIZ_RENDERERS.roundingModes = function (root, cfg) {
  const DROP = 4;                    // 16 sub-steps between output codes
  const STEP = 1 << DROP;
  let raw = 6;                       // input, in 1/16ths of an output LSB

  // The three modes, mirroring ex3_rounding_modes.vhd exactly.
  const floorDiv = (v) => Math.floor(v / STEP);
  const MODES = [
    { key: "trunc", name: "truncate", colour: VIZ_COLORS.bad,
      f: (v) => floorDiv(v) },
    { key: "half", name: "round half up", colour: VIZ_COLORS.clk,
      f: (v) => floorDiv(v + STEP / 2) },
    { key: "conv", name: "convergent", colour: VIZ_COLORS.high,
      f: (v) => floorDiv(v + STEP / 2 - 1 + (floorDiv(v) & 1 ? 1 : 0)) },
  ];

  // Mean error over every input across four output codes — enough to
  // include both an even and an odd code, which is the whole point of
  // convergent rounding.
  const LO = -2 * STEP, HI = 2 * STEP - 1;
  const bias = {};
  MODES.forEach((m) => {
    let sum = 0, n = 0;
    for (let v = LO; v <= HI; v++) { sum += m.f(v) - v / STEP; n++; }
    bias[m.key] = sum / n;
  });

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const W = 560, H = 190, padL = 40, padR = 40;
    const lo = -2, hi = 2;
    const sx = (v) => padL + (v - lo) / (hi - lo) * (W - padL - padR);
    const exact = raw / STEP;
    const isTie = ((raw % STEP) + STEP) % STEP === STEP / 2;

    let ticks = "";
    for (let k = lo; k <= hi; k++) {
      ticks += `<line x1="${sx(k)}" y1="54" x2="${sx(k)}" y2="66" stroke="${VIZ_COLORS.dim}"/>
                <text x="${sx(k)}" y="82" class="viz-tick" text-anchor="middle">${k}</text>`;
    }

    // Where each mode lands. Stack the labels so coincident results
    // stay readable rather than drawing on top of each other.
    let marks = "";
    MODES.forEach((m, i) => {
      const y = 104 + i * 26;
      const at = m.f(raw);
      marks += `
        <line x1="${sx(exact)}" y1="60" x2="${sx(at)}" y2="${y - 6}"
              stroke="${m.colour}" stroke-width="1" stroke-dasharray="3 3" opacity="0.55"/>
        <circle cx="${sx(at)}" cy="${y}" r="4.5" fill="${m.colour}"/>
        <text x="${padL - 8}" y="${y + 4}" class="viz-tick" text-anchor="end"
              fill="${m.colour}">${m.name}</text>
        <text x="${sx(at) + 10}" y="${y + 4}" class="viz-tick" fill="${m.colour}">${at}</text>`;
    });

    const row = (m) => {
      const b = bias[m.key];
      const barW = Math.abs(b) * 300;
      return `<div style="display:flex;align-items:center;gap:8px;margin:3px 0">
        <span style="color:${m.colour};min-width:118px">${m.name}</span>
        <span style="display:inline-block;height:9px;width:${barW.toFixed(1)}px;
                     background:${m.colour};opacity:0.75"></span>
        <span style="color:${VIZ_COLORS.dim}">${b >= 0 ? "+" : ""}${b.toFixed(4)} LSB</span>
      </div>`;
    };

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <line x1="${padL}" y1="60" x2="${W - padR}" y2="60"
              stroke="${VIZ_COLORS.dim}" stroke-width="1.5"/>
        ${ticks}
        <line x1="${sx(exact)}" y1="26" x2="${sx(exact)}" y2="60"
              stroke="${VIZ_COLORS.text}" stroke-width="1.5"/>
        <circle cx="${sx(exact)}" cy="60" r="4" fill="${VIZ_COLORS.text}"/>
        <text x="${sx(exact)}" y="20" class="viz-edge" text-anchor="middle"
              fill="${VIZ_COLORS.text}">${exact.toFixed(4)}</text>
        ${marks}
      </svg>
      <div class="viz-note">
        ${isTie
          ? `<b style="color:${VIZ_COLORS.warn}">Exactly halfway.</b> This is the only input where the
             three modes are allowed to disagree about direction — round-half-up always goes up,
             convergent goes to whichever neighbour is even.`
          : `Not a tie, so every mode that rounds at all agrees. Slide to a <b>.5</b> to make them differ.`}
        <div style="margin-top:10px">
          <span style="color:${VIZ_COLORS.dim}">Mean error over every input across four output codes:</span>
          ${MODES.map(row).join("")}
        </div>
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Truncation is off by nearly half an LSB <em>on average</em>, downward, every sample — that is the
          bias, and it is why it accumulates through a filter instead of averaging out. Convergent is exactly
          zero because its ties cancel; round-half-up keeps a small positive residue from ties always going up.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "input", min: -2 * STEP, max: 2 * STEP - 1, step: 1, value: raw,
      fmt: (v) => (v / STEP).toFixed(4),
      onChange: (v) => { raw = v; draw(); } },
  ]);
  draw();
};

// ============================================================
//  MODULES 28-30 — the FFT arc
// ============================================================

/* The single most useful thing to understand about the DFT, and the one
   the equation hides: each output bin is a CORRELATION. You multiply the
   signal by a test sinusoid and add up the result. If they line up the
   sum is large; if they don't, the products cancel.

   Slide the test frequency and watch the sum. Nothing here is an
   approximation or a visualisation aid -- these are the actual products
   the actual equation sums. */
VIZ_RENDERERS.dftCorrelation = function (root, cfg) {
  const N = 32;
  let sigK = 3;        // frequency present in the signal
  let testK = 3;       // frequency being tested for
  let showIm = false;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const x = [];
    for (let n = 0; n < N; n++) x.push(Math.cos(2 * Math.PI * sigK * n / N));

    // The test sinusoid, and the products the DFT actually sums.
    const re = [], im = [], pr = [], pi = [];
    let sre = 0, sim = 0;
    for (let n = 0; n < N; n++) {
      const th = -2 * Math.PI * testK * n / N;
      re.push(Math.cos(th)); im.push(Math.sin(th));
      pr.push(x[n] * Math.cos(th)); pi.push(x[n] * Math.sin(th));
      sre += pr[n]; sim += pi[n];
    }
    const mag = Math.sqrt(sre * sre + sim * sim);

    const W = 620, rowH = 62, padL = 44;
    const plotW = W - padL - 16;
    const bar = (vals, y, colour, label) => {
      const w = plotW / N;
      let s = `<text x="${padL - 8}" y="${y + 4}" class="viz-tick" text-anchor="end"
                     fill="${colour}">${label}</text>
               <line x1="${padL}" y1="${y}" x2="${W - 16}" y2="${y}"
                     stroke="${VIZ_COLORS.faint}" stroke-width="0.7"/>`;
      vals.forEach((v, i) => {
        const h = v * (rowH / 2 - 6);
        s += `<rect x="${(padL + i * w + 1).toFixed(1)}" y="${(y - Math.max(0, h)).toFixed(1)}"
                    width="${(w - 2).toFixed(1)}" height="${Math.abs(h).toFixed(1)}"
                    fill="${colour}" opacity="0.8"/>`;
      });
      return s;
    };

    const H = rowH * 3 + 40;
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        ${bar(x, rowH * 0.75, VIZ_COLORS.clk, "signal")}
        ${bar(showIm ? im : re, rowH * 1.75, VIZ_COLORS.warn, showIm ? "test (im)" : "test (re)")}
        ${bar(showIm ? pi : pr, rowH * 2.75, VIZ_COLORS.high, "product")}
      </svg>
      <div class="viz-note">
        Signal is a cosine at bin <b>${sigK}</b>. Testing for bin <b style="color:${VIZ_COLORS.warn}">${testK}</b>.
        <div style="margin-top:8px;font-family:ui-monospace,monospace">
          &Sigma; product = <b style="color:${VIZ_COLORS.high}">${sre.toFixed(2)}</b>
          ${showIm ? "" : ` + j&middot;${sim.toFixed(2)}`}
          &nbsp;&rarr;&nbsp; |X[${testK}]| = <b>${mag.toFixed(2)}</b>
        </div>
        <div style="margin-top:8px">
          ${Math.abs(testK - sigK) < 0.5
            ? `The test frequency matches the signal. Every product is positive, nothing cancels, and the
               sum is large — that is what "energy at this frequency" means.`
            : `The test frequency doesn't match. The products swing above and below zero in equal measure
               and cancel almost exactly, leaving a sum near nothing. <b>That cancellation is the whole
               mechanism.</b> The DFT isn't detecting anything clever; it is relying on mismatched sinusoids
               to average to zero.`}
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "signal bin", min: 0, max: 8, step: 1, value: sigK,
      onChange: (v) => { sigK = v; draw(); } },
    { type: "slider", label: "testing bin", min: 0, max: 8, step: 1, value: testK,
      onChange: (v) => { testK = v; draw(); } },
    { type: "toggle", label: "imaginary part", value: showIm,
      onChange: (v) => { showIm = v; draw(); } },
  ]);
  draw();
};

/* The N-th roots of unity, and the two symmetries that turn an O(N^2)
   sum into an O(N log N) one. Worth clicking through: the saving is not
   a trick, it is these two facts. */
VIZ_RENDERERS.twiddleWheel = function (root, cfg) {
  let N = 8;
  let k = 1;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const R = 82, cx = 110, cy = 105;
    const ang = (i) => -2 * Math.PI * i / N;      // W^i = e^(-j2pi i/N)
    const px = (i) => cx + R * Math.cos(ang(i));
    const py = (i) => cy + R * Math.sin(ang(i));

    let dots = "";
    for (let i = 0; i < N; i++) {
      const on = i === k % N;
      const opp = i === (k + N / 2) % N;
      dots += `<circle cx="${px(i).toFixed(1)}" cy="${py(i).toFixed(1)}"
                       r="${on || opp ? 5.5 : 3}"
                       fill="${on ? VIZ_COLORS.high : opp ? VIZ_COLORS.bad : VIZ_COLORS.faint}"/>`;
      if (on || opp) {
        dots += `<line x1="${cx}" y1="${cy}" x2="${px(i).toFixed(1)}" y2="${py(i).toFixed(1)}"
                       stroke="${on ? VIZ_COLORS.high : VIZ_COLORS.bad}" stroke-width="1.4"/>
                 <text x="${(cx + (R + 18) * Math.cos(ang(i))).toFixed(1)}"
                       y="${(cy + (R + 18) * Math.sin(ang(i)) + 4).toFixed(1)}"
                       class="viz-tick" text-anchor="middle"
                       fill="${on ? VIZ_COLORS.high : VIZ_COLORS.bad}">W^${i}</text>`;
      }
    }

    const kk = k % N;
    const opp = (k + N / 2) % N;
    const re = Math.cos(ang(kk)), im = Math.sin(ang(kk));

    wrap.innerHTML = `
      <svg viewBox="0 0 560 215" class="viz-svg">
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none"
                stroke="${VIZ_COLORS.grid}" stroke-width="1"/>
        <line x1="${cx - R - 14}" y1="${cy}" x2="${cx + R + 14}" y2="${cy}"
              stroke="${VIZ_COLORS.faint}" stroke-width="0.7"/>
        <line x1="${cx}" y1="${cy - R - 14}" x2="${cx}" y2="${cy + R + 14}"
              stroke="${VIZ_COLORS.faint}" stroke-width="0.7"/>
        ${dots}
        <text x="250" y="46" class="viz-tick" fill="${VIZ_COLORS.dim}">N = ${N}, so there are ${N} twiddles,</text>
        <text x="250" y="64" class="viz-tick" fill="${VIZ_COLORS.dim}">evenly spaced around the unit circle.</text>
        <text x="250" y="96" class="viz-tick" fill="${VIZ_COLORS.high}">W^${kk} = ${re.toFixed(4)} ${im < 0 ? "-" : "+"} j&middot;${Math.abs(im).toFixed(4)}</text>
        <text x="250" y="118" class="viz-tick" fill="${VIZ_COLORS.bad}">W^${opp} = its exact opposite</text>
        <text x="250" y="150" class="viz-tick" fill="${VIZ_COLORS.dim}">Half-wave symmetry:</text>
        <text x="250" y="168" class="viz-tick" fill="${VIZ_COLORS.text}">W^(k + N/2) = -W^k</text>
        <text x="250" y="192" class="viz-tick" fill="${VIZ_COLORS.dim}">Periodicity: W^(k+N) = W^k</text>
      </svg>
      <div class="viz-note">
        ${(re === 1 || re === -1 || Math.abs(re) < 1e-9)
          ? `<b style="color:${VIZ_COLORS.high}">This one is free.</b> It lands exactly on an axis, so it is
             1, -1, j or -j — no multiplier, just wiring and a sign. At N=4 <em>every</em> twiddle is like
             this, which is why Module 16's 4-point FFT needs no multiplier at all.`
          : `This one is a real multiplication: ${re.toFixed(4)} and ${im.toFixed(4)} are irrational, have to be
             quantised to fixed-point constants, and cost DSP blocks. Slide to k=0 or k=${N / 4} to find the
             free ones.`}
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Those two symmetries are the entire O(N log N) saving. The direct DFT computes
          <b>${N * N}</b> products for N=${N}; because half of them are the negatives of the other half and the
          sequence repeats, only <b>${(N / 2) * Math.log2(N)}</b> butterflies are actually needed.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "N", min: 4, max: 32, step: 4, value: N,
      onChange: (v) => { N = v; if (k >= N) k = 1; draw(); } },
    { type: "slider", label: "k", min: 0, max: 15, step: 1, value: k,
      onChange: (v) => { k = v; draw(); } },
  ]);
  draw();
};

/* Divide and conquer, drawn. An 8-point DFT becomes two 4-points, then
   four 2-points, then eight 1-points -- and a 1-point DFT is the sample
   itself, which is where the recursion bottoms out and why the leaves
   are in bit-reversed order. */
VIZ_RENDERERS.fftRecursion = function (root, cfg) {
  let depth = 0;     // how far the split has gone

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function split(arr, level) {
    if (level === 0) return [arr];
    const ev = arr.filter((_, i) => i % 2 === 0);
    const od = arr.filter((_, i) => i % 2 === 1);
    return [...split(ev, level - 1), ...split(od, level - 1)];
  }

  function draw() {
    const all = [0, 1, 2, 3, 4, 5, 6, 7];
    const W = 620, H = 210;
    let rows = "";
    for (let lv = 0; lv <= depth; lv++) {
      const groups = split(all, lv);
      const y = 34 + lv * 44;
      let x = 40;
      const gw = (W - 80) / groups.length;
      groups.forEach((g, gi) => {
        rows += `<rect x="${(40 + gi * gw + 3).toFixed(1)}" y="${y - 15}"
                       width="${(gw - 6).toFixed(1)}" height="26" rx="3"
                       fill="${lv === depth ? VIZ_COLORS.panel : "none"}"
                       stroke="${lv === depth ? VIZ_COLORS.high : VIZ_COLORS.grid}" stroke-width="1"/>
                 <text x="${(40 + gi * gw + gw / 2).toFixed(1)}" y="${y + 3}"
                       class="viz-tick" text-anchor="middle"
                       fill="${lv === depth ? VIZ_COLORS.text : VIZ_COLORS.dim}">${g.join(" ")}</text>`;
      });
      rows += `<text x="${W - 34}" y="${y + 3}" class="viz-tick"
                     fill="${VIZ_COLORS.faint}" text-anchor="start">${groups.length}&times;${8 / groups.length}pt</text>`;
    }

    const leaves = split(all, 3).map((g) => g[0]);
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="40" y="16" class="viz-tick" fill="${VIZ_COLORS.dim}">
          each row splits every group into its even-indexed and odd-indexed halves
        </text>
        ${rows}
      </svg>
      <div class="viz-note">
        ${depth === 0
          ? `One 8-point DFT: 64 complex multiplies if you compute it as written. Press SPLIT.`
          : depth < 3
            ? `${split(all, depth).length} DFTs of ${8 / depth === 8 ? 8 / Math.pow(2, depth) : 8 / Math.pow(2, depth)} points each.
               Two half-size DFTs plus a combining pass is cheaper than one full-size DFT — and the halves
               can be split again by the same argument.`
            : `Eight 1-point DFTs, and <b>the DFT of a single sample is that sample</b>. There is nothing left to
               compute; all the work is now in the combining passes on the way back up.
               <div style="margin-top:8px">The leaves are in the order
               <b style="color:${VIZ_COLORS.high}">${leaves.join(", ")}</b> — not sorted, and not arbitrary.
               Repeatedly sorting by the lowest bit leaves each index at the position given by reversing its bits.
               That is where bit-reversed addressing comes from, and it is a consequence of the recursion rather
               than a design choice.</div>`}
      </div>`;
  }

  vizControls(root, [
    { type: "button", label: "SPLIT", onClick: () => { if (depth < 3) { depth++; draw(); } } },
    { type: "button", label: "RESET", onClick: () => { depth = 0; draw(); } },
  ]);
  draw();
};

/* Bit-reversed addressing, made concrete. The rule is one sentence and
   nobody believes it until they watch an index turn into its reverse. */
VIZ_RENDERERS.bitReversal = function (root, cfg) {
  let bits = 3;
  let idx = 3;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  const rev = (v, b) => {
    let r = 0;
    for (let i = 0; i < b; i++) if (v & (1 << i)) r |= 1 << (b - 1 - i);
    return r;
  };
  const bin = (v, b) => v.toString(2).padStart(b, "0");

  function draw() {
    const N = 1 << bits;
    if (idx >= N) idx = N - 1;
    const r = rev(idx, bits);

    // The whole permutation, so the pairing is visible at a glance.
    const cell = 30, W = Math.max(560, N * cell + 80);
    let map = "";
    for (let i = 0; i < N; i++) {
      const ri = rev(i, bits);
      const on = i === idx;
      const partner = ri === idx;
      map += `<rect x="${(40 + i * cell).toFixed(0)}" y="26" width="${cell - 3}" height="20" rx="2"
                    fill="${on ? VIZ_COLORS.high : VIZ_COLORS.panel}"
                    stroke="${on || partner ? VIZ_COLORS.high : VIZ_COLORS.grid}"/>
              <text x="${(40 + i * cell + (cell - 3) / 2).toFixed(0)}" y="41" class="viz-tick"
                    text-anchor="middle" fill="${on ? VIZ_COLORS.panel : VIZ_COLORS.dim}">${i}</text>
              <text x="${(40 + i * cell + (cell - 3) / 2).toFixed(0)}" y="76" class="viz-tick"
                    text-anchor="middle" fill="${on ? VIZ_COLORS.high : VIZ_COLORS.dim}">${ri}</text>`;
      map += `<line x1="${(40 + i * cell + (cell - 3) / 2).toFixed(0)}" y1="48"
                    x2="${(40 + i * cell + (cell - 3) / 2).toFixed(0)}" y2="62"
                    stroke="${on ? VIZ_COLORS.high : VIZ_COLORS.grid}" stroke-width="${on ? 1.6 : 0.8}"/>`;
    }

    // The bits themselves, flipping.
    const bw = 34;
    let bitsIn = "", bitsOut = "";
    for (let i = 0; i < bits; i++) {
      const b = (idx >> (bits - 1 - i)) & 1;
      bitsIn += `<rect x="${160 + i * bw}" y="108" width="${bw - 5}" height="24" rx="2"
                       fill="${b ? VIZ_COLORS.clk : VIZ_COLORS.panel}" stroke="${VIZ_COLORS.grid}"/>
                 <text x="${160 + i * bw + (bw - 5) / 2}" y="125" class="viz-tick" text-anchor="middle"
                       fill="${b ? VIZ_COLORS.panel : VIZ_COLORS.dim}">${b}</text>`;
      const o = (r >> (bits - 1 - i)) & 1;
      bitsOut += `<rect x="${160 + i * bw}" y="156" width="${bw - 5}" height="24" rx="2"
                        fill="${o ? VIZ_COLORS.high : VIZ_COLORS.panel}" stroke="${VIZ_COLORS.grid}"/>
                  <text x="${160 + i * bw + (bw - 5) / 2}" y="173" class="viz-tick" text-anchor="middle"
                        fill="${o ? VIZ_COLORS.panel : VIZ_COLORS.dim}">${o}</text>`;
      const x1 = 160 + i * bw + (bw - 5) / 2;
      const x2 = 160 + (bits - 1 - i) * bw + (bw - 5) / 2;
      bitsIn += `<path d="M${x1},134 C${x1},146 ${x2},142 ${x2},154"
                       fill="none" stroke="${VIZ_COLORS.faint}" stroke-width="0.9"/>`;
    }

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} 200" class="viz-svg">
        <text x="34" y="41" class="viz-tick" text-anchor="end" fill="${VIZ_COLORS.dim}">in</text>
        <text x="34" y="76" class="viz-tick" text-anchor="end" fill="${VIZ_COLORS.dim}">out</text>
        ${map}
        <text x="152" y="125" class="viz-tick" text-anchor="end" fill="${VIZ_COLORS.clk}">${idx}</text>
        <text x="152" y="173" class="viz-tick" text-anchor="end" fill="${VIZ_COLORS.high}">${r}</text>
        <text x="${170 + bits * bw}" y="125" class="viz-tick" fill="${VIZ_COLORS.dim}">= ${bin(idx, bits)}</text>
        <text x="${170 + bits * bw}" y="173" class="viz-tick" fill="${VIZ_COLORS.dim}">= ${bin(r, bits)}, read backwards</text>
      </svg>
      <div class="viz-note">
        Index <b style="color:${VIZ_COLORS.clk}">${idx}</b> = <code>${bin(idx, bits)}</code> reversed is
        <code>${bin(r, bits)}</code> = <b style="color:${VIZ_COLORS.high}">${r}</b>.
        ${idx === r
          ? `<span style="color:${VIZ_COLORS.warn}"> This one is a palindrome, so it stays put.</span>`
          : ` It swaps with ${r}, and ${r} swaps back with ${idx} — the permutation is its own inverse, which
              is why an in-place FFT can do it with simple pairwise swaps and no second buffer.`}
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          In hardware this costs <b>nothing</b>: reversing a bus is how you wire it, not something you compute.
          A counter whose outputs are connected backwards IS a bit-reversed address generator.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "address bits", min: 2, max: 5, step: 1, value: bits,
      onChange: (v) => { bits = v; draw(); } },
    { type: "slider", label: "index", min: 0, max: 31, step: 1, value: idx,
      onChange: (v) => { idx = v; draw(); } },
  ]);
  draw();
};

/* Spectral leakage and windows. The most common way to get an FFT that
   is arithmetically perfect and answers the wrong question. */
VIZ_RENDERERS.spectralLeakage = function (root, cfg) {
  const N = 64;
  let freq = 8;          // in bins; fractional = not periodic in the window
  let win = "rect";

  const WINDOWS = {
    rect: { name: "rectangular (none)", f: () => 1 },
    hann: { name: "Hann", f: (n) => 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1)) },
    hamming: { name: "Hamming", f: (n) => 0.54 - 0.46 * Math.cos(2 * Math.PI * n / (N - 1)) },
    blackman: {
      name: "Blackman",
      f: (n) => 0.42 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1)) + 0.08 * Math.cos(4 * Math.PI * n / (N - 1)),
    },
  };

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const w = WINDOWS[win];
    const x = [];
    for (let n = 0; n < N; n++) x.push(Math.cos(2 * Math.PI * freq * n / N) * w.f(n));

    const mags = [];
    for (let k = 0; k <= N / 2; k++) {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const th = -2 * Math.PI * k * n / N;
        re += x[n] * Math.cos(th); im += x[n] * Math.sin(th);
      }
      mags.push(Math.sqrt(re * re + im * im));
    }
    const peak = Math.max(...mags, 1e-9);
    const dB = mags.map((m) => 20 * Math.log10(Math.max(m / peak, 1e-6)));

    const W = 620, H = 190, padL = 46, padB = 26, floor = -80;
    const bw = (W - padL - 16) / dB.length;
    const yOf = (d) => 14 + (d / floor) * (H - padB - 20);

    let bars = "";
    dB.forEach((d, k) => {
      const y = yOf(Math.max(d, floor));
      bars += `<rect x="${(padL + k * bw).toFixed(1)}" y="${y.toFixed(1)}"
                     width="${Math.max(1, bw - 1.2).toFixed(1)}"
                     height="${(H - padB - y).toFixed(1)}"
                     fill="${VIZ_COLORS.high}" opacity="${d > -6 ? 0.95 : 0.55}"/>`;
    });
    let grid = "";
    [0, -20, -40, -60, -80].forEach((d) => {
      grid += `<line x1="${padL}" y1="${yOf(d).toFixed(1)}" x2="${W - 16}" y2="${yOf(d).toFixed(1)}"
                     stroke="${VIZ_COLORS.grid}" stroke-width="0.7"/>
               <text x="${padL - 6}" y="${(yOf(d) + 4).toFixed(1)}" class="viz-tick"
                     text-anchor="end" fill="${VIZ_COLORS.faint}">${d}</text>`;
    });

    // Worst sidelobe, ignoring the main lobe.
    const pk = mags.indexOf(peak);
    let side = -999;
    dB.forEach((d, k) => { if (Math.abs(k - pk) > 2 && d > side) side = d; });

    const onBin = Math.abs(freq - Math.round(freq)) < 1e-9;
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        ${grid}${bars}
        <text x="${W - 16}" y="${H - 6}" class="viz-tick" text-anchor="end"
              fill="${VIZ_COLORS.faint}">frequency bin →</text>
        <text x="${padL}" y="${H - 6}" class="viz-tick" fill="${VIZ_COLORS.faint}">dB</text>
      </svg>
      <div class="viz-note">
        Input: a sine at bin <b>${freq.toFixed(2)}</b>, window: <b>${w.name}</b>.
        Worst sidelobe <b style="color:${side > -30 ? VIZ_COLORS.bad : VIZ_COLORS.high}">${side.toFixed(1)} dB</b>.
        <div style="margin-top:8px">
          ${onBin
            ? `Exactly on a bin, so the sine fits a whole number of cycles in the window and the transform is a
               single clean spike. This is the case textbooks draw and real signals almost never do.`
            : `<b style="color:${VIZ_COLORS.warn}">Not on a bin.</b> The sine doesn't complete a whole number of
               cycles, so the window's edges are a discontinuity — and the transform of a discontinuity is
               energy everywhere. That smear is <b>leakage</b>. The arithmetic is perfect; the question was
               wrong.`}
        </div>
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          ${win === "rect"
            ? `A window fixes it by tapering the ends to zero so there is no discontinuity to transform. Try
               Hann and watch the sidelobes drop by 30 dB — at the cost of a main lobe twice as wide, which is
               resolution you have given away.`
            : `Sidelobes are much lower, and the main lobe is wider. That is the trade in one picture: you can
               see a weak tone next to a strong one (needs low sidelobes) or two tones close together (needs a
               narrow main lobe), and every window is a position on that line.`}
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "input bin", min: 6, max: 10, step: 0.25, value: freq,
      fmt: (v) => v.toFixed(2),
      onChange: (v) => { freq = v; draw(); } },
    { type: "button", label: "RECT", onClick: () => { win = "rect"; draw(); } },
    { type: "button", label: "HANN", onClick: () => { win = "hann"; draw(); } },
    { type: "button", label: "HAMMING", onClick: () => { win = "hamming"; draw(); } },
    { type: "button", label: "BLACKMAN", onClick: () => { win = "blackman"; draw(); } },
  ]);
  draw();
};

/* Bit growth through an FFT, and the three ways of dealing with it.
   The numbers are exact: each radix-2 stage can double the magnitude,
   so an N-point transform can grow by log2(N) bits. */
VIZ_RENDERERS.fftScaling = function (root, cfg) {
  let stages = 10;      // log2(N)
  let mode = "grow";    // grow | scale | bfp

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const inW = 16;
    const W = 620, H = 172, padL = 44;
    const colW = (W - padL - 90) / (stages + 1);

    let bars = "", note = "";
    let widths = [], snr = [];
    for (let s = 0; s <= stages; s++) {
      let w;
      if (mode === "grow") w = inW + s;                 // keep every bit
      else if (mode === "scale") w = inW;               // >>1 each stage
      else w = inW;                                     // BFP: width fixed, exponent tracked
      widths.push(w);
      // Full-scale sine to quantisation noise, the same 6.02N + 1.76 that
      // Module 9 derives and Module 10's noise budget uses. This read
      // 6.02*(inW - 1) for a while -- one bit docked for the sign -- which
      // is a defensible convention on its own and the wrong one HERE: it
      // put 90 dB on this diagram and 98 dB on the noise budget for the
      // same 16-bit input, eight decibels apart, with nothing on either
      // to say why. Two conventions in one course is a worse error than
      // either convention is.
      snr.push(mode === "scale" ? 6.02 * (inW - s) + 1.76 : 6.02 * inW + 1.76);
    }

    const maxW = Math.max(...widths);
    widths.forEach((w, s) => {
      const h = (w / (maxW + 2)) * (H - 60);
      bars += `<rect x="${(padL + s * colW).toFixed(1)}" y="${(H - 34 - h).toFixed(1)}"
                     width="${(colW - 4).toFixed(1)}" height="${h.toFixed(1)}"
                     fill="${mode === "grow" ? VIZ_COLORS.warn : mode === "scale" ? VIZ_COLORS.bad : VIZ_COLORS.high}"
                     opacity="0.8"/>
               <text x="${(padL + s * colW + (colW - 4) / 2).toFixed(1)}" y="${H - 20}"
                     class="viz-tick" text-anchor="middle" fill="${VIZ_COLORS.faint}">${s}</text>`;
    });

    const finalW = widths[widths.length - 1];
    const N = Math.pow(2, stages);

    if (mode === "grow") {
      note = `<b style="color:${VIZ_COLORS.warn}">Full growth.</b> Keep every bit and nothing is ever lost —
              the transform is exact. The price is the datapath: ${inW} bits in becomes <b>${finalW}</b> bits out
              for an ${N}-point transform, and every adder, multiplier and memory downstream has to be that wide.
              Fine at N=8; at N=1024 you are carrying ${finalW}-bit complex values through ten stages.`;
    } else if (mode === "scale") {
      note = `<b style="color:${VIZ_COLORS.bad}">Scale every stage.</b> Shift right by one after each butterfly,
              so the width never changes. Overflow is impossible and the hardware is uniform — but you throw away
              an LSB per stage, so a ${inW}-bit input arrives at the output with roughly
              <b>${(inW - stages)} bits</b> of signal left. Small inputs are destroyed. This is the default in a
              lot of IP and the reason people complain that "the FFT is noisy".`;
    } else {
      note = `<b style="color:${VIZ_COLORS.high}">Block floating point.</b> Keep the width fixed, but check each
              stage for how close it came to overflowing and shift only when it actually needs it — recording how
              many shifts happened as a shared exponent for the whole block. Uniform hardware, and the precision
              of full growth for signals that don't need the headroom. The cost is the detection logic and an
              exponent everything downstream must honour.`;
    }

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="${padL - 8}" y="24" class="viz-tick" text-anchor="end" fill="${VIZ_COLORS.dim}">bits</text>
        <text x="${padL}" y="24" class="viz-tick" fill="${VIZ_COLORS.dim}">
          ${inW}-bit input, ${stages} stages, N = ${N}
        </text>
        ${bars}
        <text x="${W - 80}" y="${H - 34}" class="viz-tick" fill="${VIZ_COLORS.dim}">stage →</text>
        <text x="${W - 80}" y="60" class="viz-tick" fill="${VIZ_COLORS.text}">out: ${finalW} bits</text>
        <text x="${W - 80}" y="80" class="viz-tick" fill="${VIZ_COLORS.dim}">
          SNR ≈ ${Math.max(0, snr[snr.length - 1]).toFixed(0)} dB
        </text>
      </svg>
      <div class="viz-note">${note}
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Where the growth comes from: a butterfly is <code>A ± W·B</code> with |W| = 1, so the result can be up
          to twice either input. One bit per stage, log2(N) bits total. It is not a modelling assumption — it is
          the worst case, and a full-scale DC input hits it exactly.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "log2(N)", min: 2, max: 12, step: 1, value: stages,
      onChange: (v) => { stages = v; draw(); } },
    { type: "button", label: "FULL GROWTH", onClick: () => { mode = "grow"; draw(); } },
    { type: "button", label: "SCALE EACH STAGE", onClick: () => { mode = "scale"; draw(); } },
    { type: "button", label: "BLOCK FLOATING POINT", onClick: () => { mode = "bfp"; draw(); } },
  ]);
  draw();
};

// ============================================================
//  ANIMATED WALKTHROUGHS — the "video" the app can actually be
// ============================================================

/* A play/pause/scrub control bar over a frame-indexed render function.
 *
 * Deliberately starts PAUSED. Two reasons: motion that begins on its own
 * is hostile when you are reading the paragraph above it, and the
 * headless render test never calls the cleanup it is handed, so a
 * renderer that started a timer would keep Node alive forever.
 *
 * opts = {
 *   frames  : number of steps
 *   fps     : playback rate (default 1.4 — this is a walkthrough, not
 *             an animation; the reader has to keep up)
 *   render  : (frame) => void
 *   caption : (frame) => string   optional, shown in the bar
 * }
 */
function vizPlayer(root, opts) {
  const frames = Math.max(1, opts.frames | 0);
  const fps = opts.fps || 1.4;
  let frame = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let acc = 0;

  const bar = document.createElement("div");
  bar.className = "viz-controls viz-player";
  root.appendChild(bar);

  const btn = (label, onClick) => {
    const b = document.createElement("button");
    b.className = "viz-btn";
    b.textContent = label;
    b.onclick = onClick;
    bar.appendChild(b);
    return b;
  };

  const playBtn = btn("▶ PLAY", () => (playing ? pause() : play()));
  btn("STEP", () => { pause(); go(frame + 1 >= frames ? 0 : frame + 1); });
  btn("↺ RESET", () => { pause(); go(0); });

  const scrub = document.createElement("input");
  scrub.type = "range";
  scrub.min = "0";
  scrub.max = String(frames - 1);
  scrub.step = "1";
  scrub.value = "0";
  scrub.className = "viz-slider viz-scrub";
  scrub.oninput = () => { pause(); go(Number(scrub.value)); };
  bar.appendChild(scrub);

  const counter = document.createElement("span");
  counter.className = "viz-readout";
  bar.appendChild(counter);

  function go(f) {
    frame = Math.max(0, Math.min(frames - 1, f));
    scrub.value = String(frame);
    counter.textContent = `${frame + 1} / ${frames}`;
    opts.render(frame);
  }

  function tick(t) {
    if (!playing) return;
    if (!last) last = t;
    acc += (t - last) / 1000;
    last = t;
    if (acc >= 1 / fps) {
      acc = 0;
      if (frame + 1 >= frames) { pause(); return; }
      go(frame + 1);
    }
    raf = requestAnimationFrame(tick);
  }

  function play() {
    if (frame + 1 >= frames) go(0);
    playing = true;
    playBtn.textContent = "‖ PAUSE";
    last = 0; acc = 0;
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    playing = false;
    playBtn.textContent = "▶ PLAY";
    cancelAnimationFrame(raf);
  }

  go(0);
  return () => pause();
}

/* An 8-point decimation-in-time FFT, animated butterfly by butterfly.
   This is the real in-place algorithm on real numbers -- bit-reversed
   input order, three stages, twiddles applied where they belong -- not a
   schematic that stands in for one. Press PLAY and watch the values
   change, or scrub back to the butterfly you didn't follow. */
VIZ_RENDERERS.fftWalkthrough = function (root, cfg) {
  const N = 8, STAGES = 3;
  const INPUT = [4, 3, 2, 1, 0, 1, 2, 3];   // small, real, and hand-checkable

  const revIdx = (v) => ((v & 1) << 2) | (v & 2) | ((v >> 2) & 1);

  // Replay the algorithm once, recording a snapshot after every
  // butterfly, so scrubbing is instant and the frames cannot disagree
  // with each other.
  const snaps = [];
  {
    const re = [], im = [];
    for (let i = 0; i < N; i++) { re.push(INPUT[revIdx(i)]); im.push(0); }
    snaps.push({ re: [...re], im: [...im], stage: -1, lo: -1, hi: -1, k: 0, note: "load" });

    for (let s = 0; s < STAGES; s++) {
      const span = 1 << s;              // distance between butterfly legs
      for (let start = 0; start < N; start += span * 2) {
        for (let j = 0; j < span; j++) {
          const lo = start + j, hi = lo + span;
          const k = j * (N / (span * 2));
          const th = -2 * Math.PI * k / N;
          const wr = Math.cos(th), wi = Math.sin(th);
          const tr = re[hi] * wr - im[hi] * wi;
          const ti = re[hi] * wi + im[hi] * wr;
          const ar = re[lo], ai = im[lo];
          re[lo] = ar + tr; im[lo] = ai + ti;
          re[hi] = ar - tr; im[hi] = ai - ti;
          snaps.push({ re: [...re], im: [...im], stage: s, lo, hi, k, note: "bfly" });
        }
      }
    }
  }

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  const fmt = (r, i) =>
    Math.abs(i) < 5e-3
      ? r.toFixed(2)
      : `${r.toFixed(2)}${i < 0 ? "−" : "+"}${Math.abs(i).toFixed(2)}j`;

  function render(f) {
    const s = snaps[f];
    const W = 620, H = 300, rowH = 30, padT = 44, padL = 96;

    let rows = "";
    for (let i = 0; i < N; i++) {
      const y = padT + i * rowH;
      const active = i === s.lo || i === s.hi;
      rows += `
        <text x="${padL - 56}" y="${y + 4}" class="viz-tick" text-anchor="end"
              fill="${VIZ_COLORS.faint}">x[${revIdx(i)}]</text>
        <rect x="${padL - 46}" y="${y - 11}" width="150" height="22" rx="3"
              fill="${active ? VIZ_COLORS.raised : "none"}"
              stroke="${active ? (i === s.lo ? VIZ_COLORS.high : VIZ_COLORS.warn) : VIZ_COLORS.grid}"/>
        <text x="${padL + 29}" y="${y + 4}" class="viz-tick" text-anchor="middle"
              fill="${active ? VIZ_COLORS.text : VIZ_COLORS.dim}">${fmt(s.re[i], s.im[i])}</text>`;
    }

    // The butterfly currently being computed.
    let arm = "";
    if (s.lo >= 0) {
      const ylo = padT + s.lo * rowH, yhi = padT + s.hi * rowH;
      arm = `
        <path d="M${padL + 112},${ylo} C${padL + 150},${ylo} ${padL + 150},${yhi} ${padL + 188},${yhi}"
              fill="none" stroke="${VIZ_COLORS.high}" stroke-width="1.4"/>
        <path d="M${padL + 112},${yhi} C${padL + 150},${yhi} ${padL + 150},${ylo} ${padL + 188},${ylo}"
              fill="none" stroke="${VIZ_COLORS.warn}" stroke-width="1.4"/>
        <circle cx="${padL + 112}" cy="${ylo}" r="3.5" fill="${VIZ_COLORS.high}"/>
        <circle cx="${padL + 112}" cy="${yhi}" r="3.5" fill="${VIZ_COLORS.warn}"/>`;
    }

    const stageName = s.stage < 0 ? "input" : `stage ${s.stage + 1} of 3`;
    const th = -2 * Math.PI * s.k / N;
    const wr = Math.cos(th), wi = Math.sin(th);
    const free = Math.abs(wr) < 1e-9 || Math.abs(wi) < 1e-9;

    let note;
    if (s.stage < 0) {
      note = `<b>Load, in bit-reversed order.</b> Row 0 gets x[0], row 1 gets x[4], row 2 gets x[2] —
              the order the recursion leaves them in. Nothing has been computed yet.
              <div style="margin-top:6px;color:${VIZ_COLORS.dim}">This reordering is free: it is how the
              wires are connected, not an operation.</div>`;
    } else {
      note = `<b>${stageName}</b> — combining rows
              <b style="color:${VIZ_COLORS.high}">${s.lo}</b> and
              <b style="color:${VIZ_COLORS.warn}">${s.hi}</b>, twiddle W<sup>${s.k}</sup>
              = ${wr.toFixed(3)} ${wi < 0 ? "−" : "+"} ${Math.abs(wi).toFixed(3)}j.
              <div style="margin-top:6px">
                row ${s.lo} &larr; A + W&middot;B, &nbsp; row ${s.hi} &larr; A &minus; W&middot;B.
                ${free
                  ? `<span style="color:${VIZ_COLORS.high}">This twiddle is on an axis — no multiplier,
                     just a sign or a swap.</span>`
                  : `<span style="color:${VIZ_COLORS.warn}">This one is a genuine complex multiply.</span>`}
              </div>
              <div style="margin-top:6px;color:${VIZ_COLORS.dim}">
                Both rows are overwritten from the same two old values, which is why an FFT can work
                <em>in place</em> — no second buffer, and the reason a real core is a memory plus one butterfly
                rather than the whole network in silicon.
              </div>`;
    }

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="${padL - 46}" y="26" class="viz-tick" fill="${VIZ_COLORS.dim}">
          8-point decimation-in-time FFT, in place — ${stageName}
        </text>
        ${arm}${rows}
      </svg>
      <div class="viz-note">${note}</div>`;
  }

  return vizPlayer(root, { frames: snaps.length, fps: 1.2, render });
};

/* One butterfly, taken apart. The complex multiply is where every
   fixed-point FFT's cost and error actually lives, so it gets its own
   walkthrough rather than a line of algebra. */
VIZ_RENDERERS.butterflyStep = function (root, cfg) {
  const A = { re: 3, im: 1 }, B = { re: 2, im: -2 };
  const k = 1, N = 8;
  const th = -2 * Math.PI * k / N;
  const W = { re: Math.cos(th), im: Math.sin(th) };

  const t = { re: B.re * W.re - B.im * W.im, im: B.re * W.im + B.im * W.re };
  const out0 = { re: A.re + t.re, im: A.im + t.im };
  const out1 = { re: A.re - t.re, im: A.im - t.im };

  const c = (v) => `${v.re.toFixed(3)} ${v.im < 0 ? "−" : "+"} ${Math.abs(v.im).toFixed(3)}j`;

  const STEPS = [
    { hi: [], text: `<b>The two inputs.</b> A = ${c(A)}, B = ${c(B)}. Both complex — after the first stage of
       any FFT everything is, even when the original signal was real.` },
    { hi: ["w"], text: `<b>The twiddle.</b> W<sup>${k}</sup> = ${c(W)} for N=${N}. Magnitude exactly 1, so it
       rotates B without changing its size. Every twiddle is a pure rotation; that is why the butterfly can
       only ever double a value, never more.` },
    { hi: ["m"], text: `<b>The complex multiply.</b> W&middot;B = ${c(t)}. Written out that is
       <code>(re&middot;wr &minus; im&middot;wi, re&middot;wi + im&middot;wr)</code> — <b>four real
       multiplies and two adds</b>. This one operation dominates an FFT's DSP-block count.` },
    { hi: ["m3"], text: `<b>Three multiplies, not four.</b> Karatsuba's trick applies here:
       <code>k1 = wr(re+im)</code>, <code>k2 = re(wi&minus;wr)</code>, <code>k3 = im(wr+wi)</code>, then the
       result is <code>(k1&minus;k3, k1+k2)</code>. Three multiplies, five adds. On an FPGA that is a real
       trade — DSP blocks are scarce, adders are not.` },
    { hi: ["add"], text: `<b>Add and subtract.</b> A + W&middot;B = ${c(out0)}, A &minus; W&middot;B =
       ${c(out1)}. The rotated B is used twice, which is the whole economy of the butterfly: one multiply
       serves two outputs.` },
    { hi: ["grow"], text: `<b>And there is the bit growth.</b> |A| and |W&middot;B| can each be full scale and
       point the same way, so an output can be twice either input. One extra bit, every stage, log2(N) in
       total — the number Module 18 has to deal with.` },
  ];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function render(f) {
    const st = STEPS[f];
    const on = (id) => st.hi.includes(id);
    const box = (x, y, w, label, val, id) => `
      <rect x="${x}" y="${y}" width="${w}" height="30" rx="3"
            fill="${on(id) ? VIZ_COLORS.raised : VIZ_COLORS.panel}"
            stroke="${on(id) ? VIZ_COLORS.high : VIZ_COLORS.grid}" stroke-width="${on(id) ? 1.6 : 1}"/>
      <text x="${x + w / 2}" y="${y - 6}" class="viz-tick" text-anchor="middle"
            fill="${on(id) ? VIZ_COLORS.high : VIZ_COLORS.faint}">${label}</text>
      <text x="${x + w / 2}" y="${y + 19}" class="viz-tick" text-anchor="middle"
            fill="${on(id) ? VIZ_COLORS.text : VIZ_COLORS.dim}">${val}</text>`;

    wrap.innerHTML = `
      <svg viewBox="0 0 620 190" class="viz-svg">
        ${box(24, 40, 130, "A", c(A), "a")}
        ${box(24, 110, 130, "B", c(B), "b")}
        ${box(196, 110, 118, "W", c(W), "w")}
        ${box(356, 110, 140, on("m3") ? "W&middot;B (3 mults)" : "W&middot;B", c(t), on("m3") ? "m3" : "m")}
        ${box(356, 20, 140, "A + W&middot;B", c(out0), "add")}
        ${box(356, 62, 140, "A &minus; W&middot;B", c(out1), "add")}
        <line x1="154" y1="125" x2="196" y2="125" stroke="${VIZ_COLORS.faint}" stroke-width="1"/>
        <line x1="314" y1="125" x2="356" y2="125" stroke="${VIZ_COLORS.faint}" stroke-width="1"/>
        <path d="M154,55 C300,55 300,35 356,35" fill="none" stroke="${VIZ_COLORS.faint}" stroke-width="1"/>
        <path d="M154,55 C300,55 300,77 356,77" fill="none" stroke="${VIZ_COLORS.faint}" stroke-width="1"/>
        ${on("grow")
          ? `<text x="510" y="40" class="viz-tick" fill="${VIZ_COLORS.warn}">|out| &le; 2&middot;|in|</text>
             <text x="510" y="58" class="viz-tick" fill="${VIZ_COLORS.warn}">+1 bit</text>`
          : ""}
      </svg>
      <div class="viz-note">${st.text}</div>`;
  }

  return vizPlayer(root, { frames: STEPS.length, fps: 0.7, render });
};

/* The three shapes an FFT core comes in, priced. Same algorithm, same
   answer, three completely different machines -- and the choice is
   decided by throughput, not by taste. */
VIZ_RENDERERS.fftArchitectures = function (root, cfg) {
  let lg = 10;          // log2(N)
  let pick = 1;         // 0 parallel, 1 pipelined, 2 memory

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const N = 1 << lg;
    const totalBflies = (N / 2) * lg;

    const ARCH = [
      {
        name: "fully parallel",
        blurb: "every butterfly in the network, built in silicon",
        bflies: totalBflies,
        cycles: 1,
        mem: 0,
        colour: VIZ_COLORS.bad,
        note: `All ${totalBflies.toLocaleString()} butterflies exist at once. A transform every clock, which is
               more throughput than almost anything needs — and at N=${N} it is far more hardware than most
               devices have. Real designs use this shape only for tiny N, typically 8 or 16 inside something
               larger.`,
      },
      {
        name: "pipelined (streaming)",
        blurb: "one butterfly per stage, samples flowing through",
        bflies: lg,
        cycles: N,
        mem: N - 1,
        colour: VIZ_COLORS.high,
        note: `${lg} butterflies, one per stage, with delay lines between them holding
               ${(N - 1).toLocaleString()} words in total. Accepts one sample per clock forever and produces one
               per clock after the first transform — so it matches an ADC without any buffering. The standard
               choice when data arrives continuously, which in radio and instrumentation it always does.`,
      },
      {
        name: "memory-based",
        blurb: "one butterfly, reused, with a RAM",
        bflies: 1,
        cycles: totalBflies,
        mem: N,
        colour: VIZ_COLORS.clk,
        note: `One butterfly and a ${N.toLocaleString()}-word memory, reused
               ${totalBflies.toLocaleString()} times. Smallest by a wide margin and slowest by the same margin.
               This is Module 32's resource sharing at industrial scale, and it brings Module 32's problem with
               it: nearly all the design effort goes into the address generator, not the arithmetic.`,
      },
    ];

    const a = ARCH[pick];
    const W = 620, H = 150;

    // Bars comparing all three, so the choice is a shape rather than a number.
    const maxB = totalBflies;
    let rows = "";
    ARCH.forEach((x, i) => {
      const y = 34 + i * 34;
      const bw = Math.max(2, (x.bflies / maxB) * 240);
      const cw = Math.max(2, (x.cycles / totalBflies) * 240);
      rows += `
        <text x="128" y="${y + 4}" class="viz-tick" text-anchor="end"
              fill="${i === pick ? x.colour : VIZ_COLORS.faint}">${x.name}</text>
        <rect x="136" y="${y - 8}" width="${bw.toFixed(1)}" height="7"
              fill="${x.colour}" opacity="${i === pick ? 0.95 : 0.35}"/>
        <rect x="136" y="${y + 2}" width="${cw.toFixed(1)}" height="7"
              fill="${VIZ_COLORS.dim}" opacity="${i === pick ? 0.9 : 0.3}"/>
        <text x="392" y="${y - 2}" class="viz-tick"
              fill="${i === pick ? VIZ_COLORS.text : VIZ_COLORS.faint}">${x.bflies.toLocaleString()} bfly</text>
        <text x="392" y="${y + 9}" class="viz-tick"
              fill="${i === pick ? VIZ_COLORS.dim : VIZ_COLORS.faint}">${x.cycles.toLocaleString()} clk</text>`;
    });

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="136" y="18" class="viz-tick" fill="${VIZ_COLORS.dim}">
          N = ${N.toLocaleString()} — ${totalBflies.toLocaleString()} butterfly operations, however you arrange them
        </text>
        ${rows}
        <text x="136" y="${34 + 3 * 34}" class="viz-tick" fill="${VIZ_COLORS.faint}">
          bar 1: hardware · bar 2: clocks per transform
        </text>
      </svg>
      <div class="viz-note">
        <b style="color:${a.colour}">${a.name}</b> — ${a.blurb}.
        <div style="margin-top:8px">${a.note}</div>
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          The product is nearly constant: hardware × time ≈ the ${totalBflies.toLocaleString()} butterflies the
          algorithm requires. You are choosing where to spend, not how much.
          ${a.mem > 0
            ? ` This one also needs ${a.mem.toLocaleString()} words of storage — at 16-bit complex that is
               ${((a.mem * 32) / 8 / 1024).toFixed(1)} kB, which is block RAM, which is Module 7.`
            : ""}
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "log2(N)", min: 3, max: 12, step: 1, value: lg,
      onChange: (v) => { lg = v; draw(); } },
    { type: "button", label: "PARALLEL", onClick: () => { pick = 0; draw(); } },
    { type: "button", label: "PIPELINED", onClick: () => { pick = 1; draw(); } },
    { type: "button", label: "MEMORY", onClick: () => { pick = 2; draw(); } },
  ]);
  draw();
};

/* The twiddle ROM, and how much of it you do not need to store.
   Symmetry turns N/2 stored constants into N/8 -- a factor of four on
   top of the obvious halving, for the cost of a little addressing. */
VIZ_RENDERERS.twiddleRom = function (root, cfg) {
  let lg = 10;
  let level = 0;   // 0 none, 1 half, 2 quarter, 3 eighth

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const N = 1 << lg;
    const STEP = [
      { n: N, name: "store all N", why: "Every twiddle W^0 … W^(N-1), no cleverness at all." },
      { n: N / 2, name: "half-wave symmetry", why:
        "W^(k+N/2) = −W^k, so the second half is the first half negated. Store half; recover the rest with a " +
        "sign flip, which is an inverter." },
      { n: N / 4, name: "quarter symmetry", why:
        "Within the remaining half, the imaginary part of one quadrant is the real part of the next. Store a " +
        "quarter; recover the rest by swapping real and imaginary — wiring, again." },
      { n: N / 8, name: "eighth symmetry", why:
        "Reflect about 45°: beyond an eighth of the circle, |re| and |im| simply exchange roles. Store an eighth " +
        "and derive everything from an address transformation and two sign bits." },
    ];
    const s = STEP[level];
    const bits = 18;   // 18-bit complex twiddle, a common choice
    const bytes = (n) => (n * 2 * bits) / 8;

    const W = 620, H = 156, cx = 108, cy = 82, R = 60;
    // The stored arc.
    const frac = s.n / N;
    const end = -2 * Math.PI * frac;
    const large = frac > 0.5 ? 1 : 0;
    const arc = `M${cx},${cy} L${cx + R},${cy} A${R},${R} 0 ${large} 0
                 ${(cx + R * Math.cos(end)).toFixed(2)},${(cy + R * Math.sin(end)).toFixed(2)} Z`;

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${VIZ_COLORS.grid}"/>
        <path d="${arc}" fill="${VIZ_COLORS.high}" opacity="0.28" stroke="${VIZ_COLORS.high}"/>
        <line x1="${cx - R - 10}" y1="${cy}" x2="${cx + R + 10}" y2="${cy}"
              stroke="${VIZ_COLORS.faint}" stroke-width="0.7"/>
        <line x1="${cx}" y1="${cy - R - 10}" x2="${cx}" y2="${cy + R + 10}"
              stroke="${VIZ_COLORS.faint}" stroke-width="0.7"/>
        <text x="210" y="34" class="viz-tick" fill="${VIZ_COLORS.high}">${s.name}</text>
        <text x="210" y="60" class="viz-tick" fill="${VIZ_COLORS.text}">
          ${s.n.toLocaleString()} of ${N.toLocaleString()} twiddles stored
        </text>
        <text x="210" y="80" class="viz-tick" fill="${VIZ_COLORS.dim}">
          ${bytes(s.n).toLocaleString()} bytes at ${bits}-bit complex
        </text>
        <text x="210" y="104" class="viz-tick" fill="${VIZ_COLORS.faint}">
          down from ${bytes(N).toLocaleString()} bytes — a factor of ${(N / s.n)}×
        </text>
        <text x="210" y="128" class="viz-tick" fill="${VIZ_COLORS.dim}">
          ${bytes(s.n) <= 36864 ? "fits in one 36 kb block RAM" : "needs several block RAMs"}
        </text>
      </svg>
      <div class="viz-note">
        ${s.why}
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Everything recovered rather than stored costs a sign flip or a swap — an inverter and some wiring, the
          same currency as Module 16's twiddle by −j and its bit reversal. The price is address arithmetic and a
          harder time convincing yourself it is right, which is why plenty of real cores stop at the quarter.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "log2(N)", min: 4, max: 14, step: 1, value: lg,
      onChange: (v) => { lg = v; draw(); } },
    { type: "button", label: "ALL", onClick: () => { level = 0; draw(); } },
    { type: "button", label: "HALF", onClick: () => { level = 1; draw(); } },
    { type: "button", label: "QUARTER", onClick: () => { level = 2; draw(); } },
    { type: "button", label: "EIGHTH", onClick: () => { level = 3; draw(); } },
  ]);
  draw();
};

/* Window functions, side by side, with the four numbers that actually
   decide which one to use. Every figure here is computed from the
   window's own coefficients rather than quoted -- and they agree with
   Harris's 1978 table, which is the check that matters. */
VIZ_RENDERERS.windowCompare = function (root, cfg) {
  const N = 64;
  let pick = 1;

  const cosSum = (a) => (n) =>
    a.reduce((s, c, i) => s + (i % 2 ? -c : c) * Math.cos((2 * Math.PI * i * n) / (N - 1)), 0);

  const WINS = [
    { name: "Rectangular", f: () => 1,
      use: "None at all. Correct only when the signal is exactly periodic in the window — a synthetic test, or a tone locked to the sample clock." },
    { name: "Hann", f: cosSum([0.5, 0.5]),
      use: "The default, and usually right. Sidelobes fall away fast, the main lobe is tolerable, and nobody ever got fired for choosing it." },
    { name: "Hamming", f: cosSum([0.54, 0.46]),
      use: "Lower nearest sidelobe than Hann, but the far ones decay more slowly. Better for a strong tone right next to a weak one; worse for broadband leakage." },
    { name: "Blackman", f: cosSum([0.42, 0.5, 0.08]),
      use: "When you need to see something 60 dB down next to something loud, and can afford to lose the resolution." },
    { name: "Blackman-Harris", f: cosSum([0.35875, 0.48829, 0.14128, 0.01168]),
      use: "Sidelobes below 90 dB — beyond the dynamic range of most ADCs, so this is usually more window than the data deserves." },
    { name: "Flat-top", f: cosSum([0.21557895, 0.41663158, 0.277263158, 0.083578947, 0.006947368]),
      use: "For MEASURING AMPLITUDE, not for resolving frequency. Its scalloping loss is 0.01 dB, so a tone's height is right wherever it falls between bins. Calibration instruments use nothing else." },
  ];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  // Figures, computed once.
  const stats = WINS.map((W) => {
    const w = Array.from({ length: N }, (_, n) => W.f(n));
    const S = w.reduce((a, b) => a + b, 0);
    const S2 = w.reduce((a, b) => a + b * b, 0);
    const ZP = 16, M = N * ZP;
    const mag = [];
    for (let k = 0; k <= M / 2; k++) {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const th = (-2 * Math.PI * k * n) / M;
        re += w[n] * Math.cos(th); im += w[n] * Math.sin(th);
      }
      mag.push(Math.hypot(re, im));
    }
    const peak = mag[0];
    const db = mag.map((m) => 20 * Math.log10(Math.max(m / peak, 1e-12)));
    let i = 1;
    while (i < db.length - 1 && !(db[i] < db[i - 1] && db[i] < db[i + 1])) i++;
    const side = Math.max(...db.slice(i));
    let j = 0;
    while (j < db.length && db[j] > -3.0103) j++;
    return {
      w, db,
      side,
      bw: (2 * j) / ZP,
      cg: S / N,
      enbw: (N * S2) / (S * S),
      scallop: 20 * Math.log10(mag[ZP / 2] / peak),
    };
  });

  function draw() {
    const s = stats[pick];
    const W = 620, H = 210, padL = 44;
    const halfW = (W - padL - 24) / 2;

    // Shape, left.
    let shape = "";
    s.w.forEach((v, n) => {
      const x = padL + (n / (N - 1)) * (halfW - 10);
      const y = 150 - v * 100;
      shape += `${n ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    });

    // Spectrum, right, in dB.
    const sx = padL + halfW + 24;
    const floor = -110;
    let spec = "";
    s.db.slice(0, 16 * 8).forEach((d, k) => {
      const x = sx + (k / (16 * 8)) * (halfW - 10);
      const y = 30 + (Math.max(d, floor) / floor) * 120;
      spec += `${k ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    });
    let grid = "";
    [0, -30, -60, -90].forEach((d) => {
      const y = 30 + (d / floor) * 120;
      grid += `<line x1="${sx}" y1="${y.toFixed(1)}" x2="${sx + halfW - 10}" y2="${y.toFixed(1)}"
                     stroke="${VIZ_COLORS.grid}" stroke-width="0.7"/>
               <text x="${sx - 5}" y="${(y + 4).toFixed(1)}" class="viz-tick" text-anchor="end"
                     fill="${VIZ_COLORS.faint}">${d}</text>`;
    });

    const cell = (label, val, colour) =>
      `<div style="flex:1"><div style="color:${VIZ_COLORS.faint};font-size:10px">${label}</div>
       <div style="color:${colour};font-family:ui-monospace,monospace">${val}</div></div>`;

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="${padL}" y="20" class="viz-tick" fill="${VIZ_COLORS.dim}">shape</text>
        <line x1="${padL}" y1="150" x2="${padL + halfW - 10}" y2="150"
              stroke="${VIZ_COLORS.grid}" stroke-width="0.7"/>
        <path d="${shape}" fill="none" stroke="${VIZ_COLORS.clk}" stroke-width="1.6"/>
        <text x="${sx}" y="20" class="viz-tick" fill="${VIZ_COLORS.dim}">spectrum (dB)</text>
        ${grid}
        <path d="${spec}" fill="none" stroke="${VIZ_COLORS.high}" stroke-width="1.3"/>
        <text x="${padL}" y="180" class="viz-tick" fill="${VIZ_COLORS.text}">${WINS[pick].name}</text>
      </svg>
      <div class="viz-note">
        <div style="display:flex;gap:12px;margin-bottom:10px">
          ${cell("peak sidelobe", s.side.toFixed(1) + " dB", VIZ_COLORS.high)}
          ${cell("-3 dB width", s.bw.toFixed(2) + " bins", VIZ_COLORS.warn)}
          ${cell("coherent gain", s.cg.toFixed(3), VIZ_COLORS.clk)}
          ${cell("ENBW", s.enbw.toFixed(3) + " bins", VIZ_COLORS.clk)}
          ${cell("scalloping", s.scallop.toFixed(2) + " dB", VIZ_COLORS.bad)}
        </div>
        ${WINS[pick].use}
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Read the first two together: every dB of sidelobe suppression is paid for in main-lobe width, and
          there is no window that wins both. <b>Coherent gain</b> is what the window does to a tone's amplitude
          — divide by it to get the real level back. <b>Scalloping</b> is how much a tone can lose by sitting
          between bins, and it is why an instrument measuring amplitude uses a flat-top and nothing else.
        </div>
      </div>`;
  }

  vizControls(root, WINS.map((w, i) => ({
    type: "button", label: w.name.toUpperCase(),
    onClick: () => { pick = i; draw(); },
  })));
  draw();
};

/* Design a lowpass by the windowed-sinc method, and watch the three
   knobs fight each other. Every coefficient shown is computed here by
   the same recipe the coursework asks you to follow by hand. */
VIZ_RENDERERS.filterDesign = function (root, cfg) {
  let taps = 9, fc = 0.25, win = 1;

  const WINS = [
    { name: "rectangular (none)", f: () => 1 },
    { name: "Hamming", f: (n, N) => 0.54 - 0.46 * Math.cos(2 * Math.PI * n / (N - 1)) },
    { name: "Blackman", f: (n, N) => 0.42 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1))
        + 0.08 * Math.cos(4 * Math.PI * n / (N - 1)) },
  ];

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  const sinc = (x) => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));

  function draw() {
    const N = taps, M = (N - 1) / 2;
    const w = WINS[win];
    const h = [];
    for (let n = 0; n < N; n++) h.push(2 * fc * sinc(2 * fc * (n - M)) * w.f(n, N));
    const sum = h.reduce((a, b) => a + b, 0);
    const hn = h.map((v) => v / sum);                 // DC gain forced to 1

    const resp = (f) => {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        re += hn[n] * Math.cos(-2 * Math.PI * f * n);
        im += hn[n] * Math.sin(-2 * Math.PI * f * n);
      }
      return Math.hypot(re, im);
    };

    const W = 620, H = 210, padL = 46;
    const PTS = 200;
    let path = "";
    for (let i = 0; i <= PTS; i++) {
      const f = (i / PTS) * 0.5;
      const g = 20 * Math.log10(Math.max(resp(f), 1e-6));
      const x = padL + (i / PTS) * (W - padL - 20);
      const y = 22 + (Math.max(g, -80) / -80) * 150;
      path += `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    }

    /* PEAK SIDELOBE, measured past the first null.
     *
     * This was "the largest response above fc + 0.08" for a long time,
     * a fixed offset that has nothing to do with where the transition
     * actually ends. At 9 taps the transition has not finished by
     * fc + 0.08, so the number reported was a point ON THE SLOPE, and
     * the diagram then said things that were the opposite of the truth:
     *
     *   taps:            9      21      41      81
     *   fixed offset  -14.7   -49.5   -57.0   -59.3 dB   (Hamming)
     *   past 1st null -45.6   -54.9   -54.4   -54.2 dB
     *
     * The caption underneath promises that more taps sharpen the
     * transition and DO NOT change the stopband depth, because the
     * depth is set by the window. The old measure showed 45 dB of
     * improvement from adding taps -- and showed Hamming as WORSE than
     * rectangular at 9 taps, which inverts the entire point of a
     * window. Walking out to the first null first gives -21 dB for
     * rectangular, -54 for Hamming and -75 for Blackman, which are the
     * textbook figures and are flat in tap count, as promised.
     */
    const SCAN = 2000;
    const at = (i) => resp((i / SCAN) * 0.5);
    let k = Math.ceil((fc / 0.5) * SCAN);
    while (k < SCAN && at(k + 1) < at(k)) k++;      // descend into the first null
    let worst = 0;
    for (let j = k; j <= SCAN; j++) worst = Math.max(worst, at(j));
    let grid = "";
    [0, -20, -40, -60, -80].forEach((d) => {
      const y = 22 + (d / -80) * 150;
      grid += `<line x1="${padL}" y1="${y}" x2="${W - 20}" y2="${y}"
                     stroke="${VIZ_COLORS.grid}" stroke-width="0.7"/>
               <text x="${padL - 6}" y="${y + 4}" class="viz-tick" text-anchor="end"
                     fill="${VIZ_COLORS.faint}">${d}</text>`;
    });
    const fcx = padL + (fc / 0.5) * (W - padL - 20);

    const q = hn.map((v) => Math.round(v * 32768));

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        ${grid}
        <line x1="${fcx.toFixed(1)}" y1="22" x2="${fcx.toFixed(1)}" y2="172"
              stroke="${VIZ_COLORS.warn}" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="${fcx.toFixed(1)}" y="16" class="viz-tick" text-anchor="middle"
              fill="${VIZ_COLORS.warn}">fc</text>
        <path d="${path}" fill="none" stroke="${VIZ_COLORS.high}" stroke-width="1.6"/>
        <text x="${padL}" y="190" class="viz-tick" fill="${VIZ_COLORS.faint}">DC</text>
        <text x="${W - 20}" y="190" class="viz-tick" text-anchor="end"
              fill="${VIZ_COLORS.faint}">fs/2</text>
        <text x="${padL}" y="205" class="viz-tick" fill="${VIZ_COLORS.dim}">
          ${N} taps, ${w.name}, peak sidelobe ${(20 * Math.log10(Math.max(worst, 1e-6))).toFixed(1)} dB
        </text>
      </svg>
      <div class="viz-note">
        <div style="font-family:ui-monospace,monospace;font-size:11.5px;color:${VIZ_COLORS.dim}">
          Q1.15: ${q.join(", ")}
        </div>
        <div style="margin-top:8px">
          ${win === 0
            ? `<b style="color:${VIZ_COLORS.bad}">No window</b> means truncating the sinc abruptly, which IS a
               rectangular window — and Module 18 says exactly what that does. The ripple in the passband and the
               poor stopband are the same -13 dB sidelobes, seen from the other side.`
            : `The window has bought stopband attenuation and paid for it in transition width. Switch to
               rectangular and back to watch the trade.`}
        </div>
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          More taps sharpen the transition and do not change the stopband depth — that is set by the window
          alone. This surprises people, and it is why "add more taps" fixes a slow rolloff and never fixes
          leakage into the stopband.
          ${q.filter((v) => v === 0).length > 0
            ? ` <b style="color:${VIZ_COLORS.high}">Note the ${q.filter((v) => v === 0).length} zero
               coefficients</b> — at this cutoff the sinc's nulls land exactly on taps, and a zero tap needs no
               multiplier.`
            : ""}
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "taps", min: 5, max: 33, step: 2, value: taps,
      onChange: (v) => { taps = v; draw(); } },
    { type: "slider", label: "fc (x fs)", min: 0.05, max: 0.45, step: 0.05, value: fc,
      fmt: (v) => v.toFixed(2), onChange: (v) => { fc = v; draw(); } },
    { type: "button", label: "NO WINDOW", onClick: () => { win = 0; draw(); } },
    { type: "button", label: "HAMMING", onClick: () => { win = 1; draw(); } },
    { type: "button", label: "BLACKMAN", onClick: () => { win = 2; draw(); } },
  ]);
  draw();
};

/* A dynamic-range budget through a signal chain. Every number is
   computed from the stage settings rather than quoted, because the
   whole point of a budget is that it is arithmetic you can check. */
VIZ_RENDERERS.noiseBudget = function (root, cfg) {
  let bits = 16;
  let taps = 32;
  let roundEach = false;
  let headroom = "l1";     // l1 = design for worst case, l2 = for RMS

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    // Input quantisation, the floor everything else is measured against.
    const adcSnr = 6.02 * bits + 1.76;

    // Rounding once at the output costs nothing extra; rounding every
    // product multiplies the noise power by the tap count.
    const roundPenalty = roundEach ? 10 * Math.log10(taps) : 0;

    // Headroom. A filter's worst-case gain is the sum of |h| (L1); its
    // gain on noise-like input is sqrt(sum h^2) (L2). Guaranteeing no
    // overflow means budgeting L1; budgeting L2 uses the bits and
    // accepts a rare clip.
    //
    // Model a lowpass-ish tap set so the two norms differ realistically.
    const h = [];
    for (let n = 0; n < taps; n++) {
      const x = (n - (taps - 1) / 2) / (taps / 6);
      h.push(Math.exp(-x * x));
    }
    const l1 = h.reduce((a, b) => a + Math.abs(b), 0);
    const l2 = Math.sqrt(h.reduce((a, b) => a + b * b, 0));
    const guardBits = Math.ceil(Math.log2(headroom === "l1" ? l1 : l2));
    const wasted = headroom === "l1" ? 20 * Math.log10(l1 / l2) : 0;

    const outSnr = adcSnr - roundPenalty - wasted;

    const W = 620, H = 150, padL = 120;
    const bar = (y, label, db, colour, note) => {
      const w = Math.max(0, (db / 120) * (W - padL - 90));
      return `
        <text x="${padL - 8}" y="${y + 4}" class="viz-tick" text-anchor="end"
              fill="${VIZ_COLORS.dim}">${label}</text>
        <rect x="${padL}" y="${y - 8}" width="${w.toFixed(1)}" height="14"
              fill="${colour}" opacity="0.8"/>
        <text x="${padL + w + 8}" y="${y + 4}" class="viz-tick"
              fill="${VIZ_COLORS.text}">${db.toFixed(1)} dB</text>
        ${note ? `<text x="${padL + w + 78}" y="${y + 4}" class="viz-tick"
                        fill="${VIZ_COLORS.faint}">${note}</text>` : ""}`;
    };

    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <text x="${padL}" y="18" class="viz-tick" fill="${VIZ_COLORS.faint}">
          usable dynamic range through the chain
        </text>
        ${bar(44, "ADC / input", adcSnr, VIZ_COLORS.high, `${bits}-bit`)}
        ${bar(76, "after rounding", adcSnr - roundPenalty, VIZ_COLORS.clk,
              roundEach ? `-${roundPenalty.toFixed(1)} dB` : "no loss")}
        ${bar(108, "after headroom", outSnr, VIZ_COLORS.warn,
              wasted > 0 ? `-${wasted.toFixed(1)} dB` : "fully used")}
      </svg>
      <div class="viz-note">
        <div style="margin-bottom:8px">
          ${roundEach
            ? `<b style="color:${VIZ_COLORS.bad}">Rounding every product</b> adds ${taps} independent
               roundings instead of one, so the noise power is ${taps} times larger
               &mdash; <b>${roundPenalty.toFixed(1)} dB</b> thrown away for nothing. Accumulate at full
               width and round once at the end; the accumulator costs a few bits and the DSP block has them.`
            : `<b style="color:${VIZ_COLORS.high}">Rounding once at the output</b> is free: one rounding
               however many taps. This is the single cheapest dB you will ever recover in a DSP design.`}
        </div>
        <div>
          ${headroom === "l1"
            ? `<b>Budgeting for the worst case</b> means ${guardBits} guard bits, enough that
               <em>no</em> input can overflow &mdash; because the peak gain is the sum of |h| and it needs every
               tap to line up with the signal at once. Safe, and it leaves <b>${wasted.toFixed(1)} dB</b>
               unused for any realistic input.`
            : `<b>Budgeting for RMS</b> uses sqrt(sum h&sup2;) instead, which is the gain a noise-like signal
               actually sees. ${guardBits} guard bits, the full range used &mdash; and a rare clip when the
               input conspires. That is a system decision, not an arithmetic one.`}
        </div>
        <div style="margin-top:8px;color:${VIZ_COLORS.dim}">
          Peak gain (L1) = ${l1.toFixed(2)} &nbsp;&middot;&nbsp; RMS gain (L2) = ${l2.toFixed(2)}
          &nbsp;&middot;&nbsp; ratio ${(20 * Math.log10(l1 / l2)).toFixed(2)} dB. The gap widens with tap
          count, which is why long filters are where headroom decisions start costing real bits.
        </div>
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "input bits", min: 8, max: 24, step: 2, value: bits,
      onChange: (v) => { bits = v; draw(); } },
    { type: "slider", label: "taps", min: 4, max: 128, step: 4, value: taps,
      onChange: (v) => { taps = v; draw(); } },
    { type: "toggle", label: "round every product", value: roundEach,
      onChange: (v) => { roundEach = v; draw(); } },
    { type: "button", label: "WORST CASE", onClick: () => { headroom = "l1"; draw(); } },
    { type: "button", label: "RMS", onClick: () => { headroom = "l2"; draw(); } },
  ]);
  draw();
};

/* ------------------------------------------------------------------
   decimationAlias — M20.
   Why a decimator needs its filter, shown as the same signal coming
   back as a different one.

   Dropping every other sample is trivial to implement and wrong on its
   own: anything above fs/4 folds down and reappears as a lower
   frequency, indistinguishable from a real signal at that frequency
   once it has happened. The half-band filter is not a refinement, it is
   the thing that makes the operation invertible in the band you kept.
   ------------------------------------------------------------------ */
VIZ_RENDERERS.decimationAlias = function (root, cfg) {
  let f = (cfg && cfg.f) || 0.35;   // cycles per input sample
  let filtered = false;

  // A half-band lowpass, cutoff fs/4. Odd taps, every other one zero
  // apart from the centre -- the coincidence M20.3 is about.
  const H = [-0.0207, 0, 0.0703, 0, -0.1719, 0, 0.6221, 1.0, 0.6221,
             0, -0.1719, 0, 0.0703, 0, -0.0207];
  const HSUM = H.reduce((a, b) => a + b, 0);

  const N = 64;
  const box = document.createElement("div");
  root.appendChild(box);

  function draw() {
    const xin = [];
    for (let n = 0; n < N; n++) xin.push(Math.sin(2 * Math.PI * f * n));

    // Optional anti-alias filter, then keep every other sample.
    const src = [];
    for (let n = 0; n < N; n++) {
      if (!filtered) { src.push(xin[n]); continue; }
      let acc = 0;
      for (let k = 0; k < H.length; k++) {
        const i = n - k + ((H.length - 1) >> 1);
        if (i >= 0 && i < N) acc += H[k] * xin[i];
      }
      src.push(acc / HSUM);
    }
    const kept = [];
    for (let n = 0; n < N; n += 2) kept.push([n, src[n]]);

    // What frequency does the decimated stream appear to carry? Above
    // fs/4 it folds: 0.5 - f in cycles-per-input-sample.
    const aliased = f > 0.25;
    const apparent = aliased ? 0.5 - f : f;
    const kill = filtered && aliased;      // the filter removed it first
    const peak = Math.max(...kept.map(([, v]) => Math.abs(v)), 0.001);

    box.innerHTML =
      `<div class="viz-row">` +
      plotXY({
        width: 520, height: 150, xMin: 0, xMax: N - 1, yMin: -1.2, yMax: 1.2,
        xLabel: "input sample n", yLabel: "x[n]", xTicks: 4,
        yFmt: v => v.toFixed(1),
        series: [
          { points: xin.map((v, n) => [n, v]), color: VIZ_COLORS.dim, width: 1 },
          { points: src.map((v, n) => [n, v]), color: VIZ_COLORS.clk, width: 1.6 },
          { points: kept, mode: "stem", color: VIZ_COLORS.high },
        ],
      }) +
      `</div>` +
      `<div class="viz-note" style="margin-top:6px">
         <span style="color:${VIZ_COLORS.dim}">grey</span> input &nbsp;&middot;&nbsp;
         <span style="color:${VIZ_COLORS.clk}">blue</span> after the ${filtered ? "half-band filter" : "(no filter)"}
         &nbsp;&middot;&nbsp; <span style="color:${VIZ_COLORS.high}">green stems</span> the samples you keep
       </div>` +
      `<div class="viz-readout" style="margin-top:8px">
        Input frequency <b>${f.toFixed(3)}&middot;fs</b>.
        ${kill
          ? `Above fs/4, so the filter removes it before the drop. The kept samples are
             nearly flat (peak ${peak.toFixed(3)}) &mdash; the signal is <b>gone</b>, which is
             honest. It cannot survive at half the rate, and the filter says so instead of
             letting it come back wearing a disguise.`
          : aliased
            ? `Above fs/4. With no filter, dropping every other sample folds it down: it
               reappears at <b>${apparent.toFixed(3)}&middot;fs</b> of the ORIGINAL rate and is now
               indistinguishable from a genuine signal there. Nothing downstream can undo this.`
            : `Below fs/4, so decimation is safe: it stays at
               <b>${apparent.toFixed(3)}&middot;fs</b> and the filter changes little.`}
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "input freq (×fs)", min: 0.02, max: 0.48, step: 0.01, value: f,
      onChange: (v) => { f = v; draw(); } },
    { type: "toggle", label: "anti-alias filter", value: filtered,
      onChange: (v) => { filtered = v; draw(); } },
    { type: "button", label: "SAFE (0.15)", onClick: () => { f = 0.15; draw(); } },
    { type: "button", label: "ALIASES (0.35)", onClick: () => { f = 0.35; draw(); } },
  ]);
  draw();
};

/* ------------------------------------------------------------------
   barkerCorrelator — M21.
   Why a Barker code, and not just any code.

   Sliding a length-7 Barker sequence against a stream containing it
   gives 7 at the alignment and never more than 1 anywhere else. That
   ratio is the whole reason these codes exist: the detector's threshold
   has somewhere safe to sit. Corrupt a chip and the peak drops to 5 --
   still clear of the sidelobes, which is what "tolerant" means here and
   why the coursework's threshold must be a comparison, not an equality.
   ------------------------------------------------------------------ */
VIZ_RENDERERS.barkerCorrelator = function (root, cfg) {
  const CODE = [1, 1, 1, -1, -1, 1, -1];          // Barker-7
  let flips = (cfg && cfg.flips) || 0;            // chips corrupted
  let threshold = 5;
  let offset = 9;                                 // where the code sits

  const box = document.createElement("div");
  root.appendChild(box);

  function draw() {
    // Silence around the burst, not filler chips.
    //
    // The "sidelobes never exceed 1" property is a statement about the
    // code's own aperiodic autocorrelation -- the code slid against
    // ITSELF with nothing either side. An earlier version of this
    // diagram surrounded the code with a periodic +/-1 pattern, which
    // correlated with it at a worst sidelobe of 5 while the caption
    // still claimed 1. The picture was wrong and the words were wrong
    // with it, which is the exact failure this course keeps teaching.
    //
    // Silence is also the honest scenario: a preamble search runs
    // between bursts. Real co-channel traffic raises the sidelobes,
    // which is why a detector needs threshold margin -- worth saying,
    // but not worth pretending the Barker bound covers it.
    const LEN = 32;
    const rx = new Array(LEN).fill(0);
    for (let i = 0; i < CODE.length; i++) rx[offset + i] = CODE[i];
    // Corrupt the first `flips` chips of the embedded code.
    for (let i = 0; i < flips && i < CODE.length; i++) rx[offset + i] *= -1;

    // Sliding correlation: sum(rx[n+k] * CODE[k]).
    const corr = [];
    for (let n = 0; n + CODE.length <= LEN; n++) {
      let acc = 0;
      for (let k = 0; k < CODE.length; k++) acc += rx[n + k] * CODE[k];
      corr.push([n, acc]);
    }
    const atPeak = corr[offset] ? corr[offset][1] : 0;
    const others = corr.filter(([n]) => n !== offset).map(([, v]) => Math.abs(v));
    const worstSide = others.length ? Math.max(...others) : 0;
    const fires = corr.filter(([, v]) => v >= threshold).length;

    box.innerHTML =
      `<div class="viz-row">` +
      plotXY({
        width: 520, height: 110, xMin: 0, xMax: LEN - 1, yMin: -1.4, yMax: 1.4,
        xLabel: "received chip", yLabel: "rx", xTicks: 4, yTicks: 2,
        yFmt: v => (Math.abs(v) < 0.1 ? "0" : v > 0 ? "+1" : "-1"),
        series: [{ points: rx.map((v, n) => [n, v]), mode: "stem",
                   color: VIZ_COLORS.dim }],
      }) +
      `</div><div class="viz-row">` +
      plotXY({
        width: 520, height: 165, xMin: 0, xMax: LEN - 1, yMin: -3, yMax: 8,
        xLabel: "correlator lag", yLabel: "correlation", xTicks: 4,
        series: [
          { points: corr, mode: "stem", color: VIZ_COLORS.high },
          { points: [[0, threshold], [LEN - 1, threshold]],
            color: VIZ_COLORS.warn, dash: "4 3", width: 1.4 },
        ],
      }) +
      `</div>` +
      `<div class="viz-readout" style="margin-top:8px">
        Peak <b style="color:${VIZ_COLORS.high}">${atPeak}</b> at lag ${offset};
        largest sidelobe <b>${worstSide}</b>; threshold
        <b style="color:${VIZ_COLORS.warn}">${threshold}</b> fires <b>${fires}</b>&times;.
        ${flips === 0
          ? `Clean: 7 against a sidelobe of 1. That gap is the definition of a Barker code
             &mdash; it is not that the peak is large, it is that everything else is small.`
          : atPeak >= threshold && worstSide < atPeak
            ? `${flips} chip(s) corrupted, so the peak falls to ${atPeak} &mdash; every wrong chip
               costs 2, not 1, because it flips from adding to subtracting. Still above the
               threshold, so detection holds. A threshold written as <code>= 7</code> would
               have missed this; <code>&gt;= ${threshold}</code> does not.`
            : worstSide >= atPeak
              ? `${flips} chip(s) corrupted. The peak is down to ${atPeak} and a sidelobe has
                 reached ${worstSide} &mdash; the correlator's best answer is now the WRONG lag.
                 That is worse than a miss: a miss retries, a false alignment hands the rest of
                 the system a confident answer that is off by a chip. Damage the code enough and
                 it stops being a Barker code at all; the &le;1 sidelobe bound is a property of
                 the exact sequence, not of anything nearby.`
              : `${flips} chip(s) corrupted and the peak has fallen to ${atPeak}, below the
                 threshold. Detection is lost &mdash; this is where the code's tolerance ends.`}
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "corrupted chips", min: 0, max: 4, step: 1, value: flips,
      onChange: (v) => { flips = v; draw(); } },
    { type: "slider", label: "threshold", min: 3, max: 7, step: 1, value: threshold,
      onChange: (v) => { threshold = v; draw(); } },
    { type: "slider", label: "code position", min: 2, max: 22, step: 1, value: offset,
      onChange: (v) => { offset = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   restoringDivide — M15.2, the long division you already know.

   The module's claim is that division is INHERENTLY SEQUENTIAL: the
   second quotient digit depends on what the first one caused you to
   subtract, so it becomes a chain rather than a grid the way
   multiplication does. Prose can assert that. A table of the actual
   steps shows it, because you can see each row's remainder arriving
   from the row above.

   Shows every step on arrival rather than requiring a press. The
   whole point is the shape of the chain, and a chain with one link
   visible is not a chain.
   ============================================================ */
VIZ_RENDERERS.restoringDivide = function (root, cfg) {
  let dividend = 0xB7;          // 183
  let divisor = 0x0D;           // 13
  const W = 8;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function steps() {
    // Textbook restoring division, exactly the shape of the VHDL:
    // shift the remainder left, bring down the next dividend bit,
    // try to subtract, keep it only if it did not go negative.
    const out = [];
    let rem = 0, quot = 0;
    for (let i = W - 1; i >= 0; i--) {
      const bit = (dividend >> i) & 1;
      const shifted = (rem << 1) | bit;
      const trial = shifted - divisor;
      const fits = trial >= 0;
      rem = fits ? trial : shifted;
      quot = (quot << 1) | (fits ? 1 : 0);
      out.push({ i, bit, shifted, trial, fits, rem, quot });
    }
    return out;
  }

  function draw() {
    const rows = steps();
    const last = rows[rows.length - 1];
    const bin = (v, n) => v.toString(2).padStart(n, "0");

    const body = rows.map((r) => `
      <tr>
        <td style="color:${VIZ_COLORS.faint}">${W - 1 - r.i}</td>
        <td>${r.bit}</td>
        <td>${r.shifted}</td>
        <td style="color:${VIZ_COLORS.dim}">${r.shifted} &minus; ${divisor} = ${r.trial}</td>
        <td style="color:${r.fits ? VIZ_COLORS.high : VIZ_COLORS.bad}">
          ${r.fits ? "fits &rarr; 1" : "negative &rarr; 0"}
        </td>
        <td style="color:${VIZ_COLORS.warn}">${r.rem}</td>
      </tr>`).join("");

    wrap.innerHTML = `
      <div class="viz-note" style="margin-bottom:10px">
        <b>${dividend}</b> &divide; <b>${divisor}</b> &nbsp;&middot;&nbsp;
        quotient <b style="color:${VIZ_COLORS.high}">${last.quot}</b>
        (${bin(last.quot, W)}), remainder
        <b style="color:${VIZ_COLORS.warn}">${last.rem}</b>
        &nbsp;&middot;&nbsp; ${W} steps, one quotient bit each
      </div>
      <table class="viz-table">
        <tr>
          <th>step</th>
          <th>bit in</th>
          <th>remainder&lt;&lt;1 | bit</th>
          <th>trial subtract</th>
          <th>quotient bit</th>
          <th>remainder out</th>
        </tr>
        ${body}
      </table>
      <div class="viz-note">
        Read the last column down, then across into the next row's third
        column. <b>That is the dependency.</b> Every row's remainder is the
        next row's input, so no step can begin before the one above it has
        finished &mdash; which is why this is ${W} clock cycles and not a
        grid of gates. A multiplier has no such chain: every partial
        product is known from the operands alone, so they all form at once.
        <br><br>
        Note the fourth column is where <b>the extra bit</b> comes from.
        <code>remainder&lt;&lt;1 | bit</code> can reach nearly twice the
        divisor before the subtraction pulls it back, so the working
        register needs WIDTH+1 bits. Size it at WIDTH and small test
        values still pass &mdash; it is only large operands that overflow.
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "dividend", min: 1, max: 255, step: 1, value: dividend,
      onChange: (v) => { dividend = v; draw(); } },
    { type: "slider", label: "divisor", min: 1, max: 63, step: 1, value: divisor,
      onChange: (v) => { divisor = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   commaAlign — M31.3, the receiver's real problem: no punctuation.

   A serial link carries bits, not bytes. Nothing in the stream says
   where one word ends and the next begins, and a receiver that guesses
   wrong by a single bit produces a steady flow of plausible garbage --
   every byte a blend of two real ones, no errors reported anywhere.

   Shows both readings of the same bits at once, because the point is
   that they are the SAME BITS. The offset slider is the receiver's
   guess; only one value of it is right, and nothing in the data says
   which without the comma.
   ============================================================ */
VIZ_RENDERERS.commaAlign = function (root, cfg) {
  // K28.5's comma octet, then two payload bytes. The comma is chosen so
  // its bit pattern cannot occur in encoded data, including across a
  // word boundary -- which is a large part of why line codes exist.
  const COMMA = 0b10111100;                  // 0xBC
  const PAYLOAD = [0x4A, 0xD2];
  const bytes = [COMMA].concat(PAYLOAD);
  const bits = [];
  bytes.forEach((b) => { for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1); });

  let offset = 3;                            // the receiver's guess

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const hex = (v) => "0x" + v.toString(16).toUpperCase().padStart(2, "0");
    // Where the comma actually starts, and what the receiver reads if it
    // slices the stream `offset` bits later than that.
    const words = [];
    for (let start = offset; start + 8 <= bits.length; start += 8) {
      let v = 0;
      for (let k = 0; k < 8; k++) v = (v << 1) | bits[start + k];
      words.push({ start, v });
    }
    const aligned = offset === 0;

    const cell = (b, i) => {
      const inWord = words.some((w) => i >= w.start && i < w.start + 8);
      const isBoundary = words.some((w) => i === w.start);
      return `<span class="viz-bitrow" style="
          display:inline-block;width:15px;text-align:center;
          font-family:var(--font-mono);font-size:11px;
          color:${inWord ? VIZ_COLORS.text : VIZ_COLORS.faint};
          border-left:${isBoundary ? "2px solid " + VIZ_COLORS.warn : "none"};
          background:${i < 8 ? "rgba(79,184,255,0.12)" : "transparent"}">${b}</span>`;
    };

    wrap.innerHTML = `
      <div class="viz-note" style="margin-bottom:6px">
        The wire, ${bits.length} bits. The blue span is the comma
        <b>${hex(COMMA)}</b>; the orange rules are where the receiver has
        decided a byte begins.
      </div>
      <div style="line-height:1.9;margin-bottom:10px">${bits.map(cell).join("")}</div>
      <div class="viz-note">
        <div style="margin-bottom:6px">
          Receiver reads:
          ${words.map((w) => `<b style="color:${aligned ? VIZ_COLORS.high : VIZ_COLORS.bad}">${hex(w.v)}</b>`).join(" &middot; ")}
          &nbsp;&nbsp;<span style="color:${VIZ_COLORS.faint}">(sent:
          ${bytes.map((b) => hex(b)).join(" &middot; ")})</span>
        </div>
        ${aligned
          ? `<b style="color:${VIZ_COLORS.high}">Aligned.</b> The comma is
             found where it was sent, and every byte after it is the byte
             that was transmitted.`
          : `<b style="color:${VIZ_COLORS.bad}">Off by ${offset} bit${offset === 1 ? "" : "s"}.</b>
             Every byte the receiver produces is the tail of one transmitted
             byte glued to the head of the next. The link is not dropping
             anything and nothing reports an error &mdash; the bits are all
             arriving, correctly, and being cut in the wrong places. This is
             what a working link with no alignment looks like, and it is
             why the receiver hunts for a pattern that cannot occur in data
             rather than trusting a counter.`}
      </div>`;
  };

  vizControls(root, [
    { type: "slider", label: "receiver's guess", min: 0, max: 7, step: 1, value: offset,
      fmt: (v) => v + " bits", onChange: (v) => { offset = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   lineBufferWindow — M33.2 and M33.3, the two line buffers and the
   bug that turns a window into a diagonal.

   Two claims from the module, both hard to believe from prose alone:

   1. A streaming 3x3 filter needs two rows of history, not a frame.
      The grid shows exactly which pixels are still needed: everything
      before the window's top-left is spent and can be discarded.

   2. Feed the second line buffer from an already-registered signal and
      the three taps end up 0, W and 2W+1 registers behind instead of
      0, W and 2W. The "window" is then a diagonal stripe -- and it
      still produces a plausible, smooth, roughly right-sized output,
      which is why the bug survives eyeballing. Toggle it and watch the
      shape shear rather than break.
   ============================================================ */
VIZ_RENDERERS.lineBufferWindow = function (root, cfg) {
  const W = 8, H = 5;
  // Starts where the window is FULLY populated. At pos 13 three of the
  // nine taps are still negative, the working set reads 11 rather than
  // 19, and the diagram quietly understates its own argument on arrival
  // -- which is the one view most readers will ever see.
  let pos = 2 * W + 5;          // index of the pixel currently arriving
  let skewed = false;           // the 2W+1 bug

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    // Taps as offsets BACK from the newest pixel. A streaming window
    // trails the arriving pixel -- it cannot contain anything that has
    // not been received yet, which the first version of this got wrong
    // by indexing forward and claiming a 9-pixel working set for what
    // is really a bit over two rows.
    //
    // Correct: the window's bottom-right corner IS the arriving pixel,
    // so the rows sit 2W, W and 0 behind it, each spanning the two
    // columns before it. Skewed: the second line buffer is fed from an
    // already-registered signal and inherits one extra cycle, so its
    // row lands at 2W+1.
    const lag = skewed ? [2 * W + 1, W, 0] : [2 * W, W, 0];
    const taps = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        taps.push(pos - lag[r] - (2 - c));
      }
    }
    const inWindow = new Set(taps.filter((i) => i >= 0 && i < W * H));
    const oldestNeeded = Math.min.apply(null, taps.filter((i) => i >= 0));

    let cells = "";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const arrived = i <= pos;
        const held = arrived && i >= oldestNeeded;
        const win = inWindow.has(i);
        const bg = win
          ? (skewed ? "rgba(255,107,107,0.30)" : "rgba(57,255,159,0.28)")
          : held ? "rgba(79,184,255,0.14)" : "transparent";
        const fg = !arrived ? VIZ_COLORS.faint
          : win ? (skewed ? VIZ_COLORS.bad : VIZ_COLORS.high)
          : held ? VIZ_COLORS.clk : VIZ_COLORS.dim;
        cells += `<span style="display:inline-block;width:26px;height:22px;
            line-height:22px;text-align:center;margin:1px;border-radius:3px;
            font-family:var(--font-mono);font-size:10.5px;
            background:${bg};color:${fg};
            outline:${i === pos ? "1px solid " + VIZ_COLORS.warn : "none"}">${i}</span>`;
      }
      cells += "<br>";
    }

    const held = pos - oldestNeeded + 1;
    wrap.innerHTML = `
      <div style="margin-bottom:10px">${cells}</div>
      <div class="viz-note">
        Pixel <b style="color:${VIZ_COLORS.warn}">${pos}</b> is arriving.
        <b style="color:${skewed ? VIZ_COLORS.bad : VIZ_COLORS.high}">Green/red</b>
        is the 3&times;3 window,
        <b style="color:${VIZ_COLORS.clk}">blue</b> is what must still be
        held to form it &mdash; <b>${held} pixels</b>, about two rows, not a
        frame. Everything grey is spent and can be dropped. That is the
        whole argument for a line buffer: a 1080p frame is 2 MB, and two
        rows of it are 3.8 kB.
        <br><br>
        ${skewed
          ? `<b style="color:${VIZ_COLORS.bad}">Taps at 0, W and 2W+1.</b>
             The second line buffer is fed from an already-registered
             signal, so it inherits one extra cycle. The window is now a
             diagonal stripe. Notice what it is <em>not</em>: it is not
             empty, not out of range, not an error. It still reads nine
             real neighbouring-ish pixels and still produces a smooth,
             plausible, roughly right-sized output. Nothing downstream can
             tell. Only a comparison against a reference model finds it.`
          : `<b style="color:${VIZ_COLORS.high}">Taps at 0, W and 2W.</b>
             Three rows, aligned in the same three columns. Turn on the
             skew to see what one stray register does to that shape.`}
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "pixel arriving", min: 2 * W + 2, max: W * H - 1,
      step: 1, value: pos, onChange: (v) => { pos = v; draw(); } },
    { type: "toggle", label: "skew the taps (2W+1)", value: skewed,
      onChange: (v) => { skewed = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   codeAnatomy — a real source file, read aloud one region at a time.

   WHY THIS EXISTS. Computed from the course's own VHDL: 37 of the 55
   constructs in the syntax reference first appear in MODULE 1. The
   first file a reader is ever shown uses fifteen of them and was
   introduced by two sentences, neither about how to read it. A
   reference tab does not fix that -- you cannot look up a word you do
   not know is a word. This walks the actual file instead.

   The source is NOT stored here. Viz.tsx injects cfg.source from the
   file named in cfg.file, the same single copy the listing and the RUN
   button use, and regions address it by line number. Each region
   carries an `expect` string that must appear on its first line, which
   verify_exercises checks -- so editing the file without moving the
   annotations is a test failure rather than a walkthrough that
   confidently describes the wrong line.
   ============================================================ */
VIZ_RENDERERS.codeAnatomy = function (root, cfg) {
  const FALLBACK = {
    source: [
      "entity and_gate is",
      "    port (",
      "        a, b : in  std_logic;",
      "        y    : out std_logic",
      "    );",
      "end entity and_gate;",
      "",
      "architecture rtl of and_gate is",
      "begin",
      "    y <= a and b;",
      "end architecture rtl;",
    ].join("\n"),
    regions: [
      { from: 1, to: 6, title: "The entity — the outside of the box",
        body: "Names the block and lists its pins. Nothing here says what the block does; " +
              "it is the symbol on a schematic, not the circuit inside it." },
      { from: 8, to: 11, title: "The architecture — the inside",
        body: "What the block does. Everything between <code>begin</code> and <code>end</code> " +
              "describes hardware that exists all at once, not steps run in order." },
      { from: 10, to: 10, title: "One wire, driven",
        body: "<code>&lt;=</code> reads as <em>is driven by</em>. y is permanently connected " +
              "to the output of an AND gate; this is a description of a wire, not an instruction." },
    ],
  };
  const source = String(cfg.source || FALLBACK.source).replace(/\r\n/g, "\n");
  const regions = (cfg.regions && cfg.regions.length ? cfg.regions : FALLBACK.regions);
  const lines = source.split("\n");
  let cur = 0;

  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const r = regions[cur];
    // Show the region with a few lines of context either side, so a
    // 70-line file does not have to be scrolled to follow the cursor.
    const lo = Math.max(1, r.from - 3), hi = Math.min(lines.length, r.to + 3);
    let code = "";
    for (let n = lo; n <= hi; n++) {
      const on = n >= r.from && n <= r.to;
      code += `<div style="display:flex;background:${on ? "rgba(57,255,159,0.10)" : "transparent"};
                           border-left:3px solid ${on ? VIZ_COLORS.high : "transparent"}">
          <span style="width:34px;flex-shrink:0;text-align:right;padding-right:10px;
                       color:${VIZ_COLORS.faint};user-select:none">${n}</span>
          <span style="white-space:pre;color:${on ? VIZ_COLORS.text : VIZ_COLORS.dim}">${esc(lines[n - 1] || " ")}</span>
        </div>`;
    }
    const dots = regions.map((_, i) =>
      `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;
                    background:${i === cur ? VIZ_COLORS.high : i < cur ? VIZ_COLORS.dim : VIZ_COLORS.grid}"></span>`).join("");

    wrap.innerHTML = `
      <div style="font-family:var(--font-mono);font-size:10px;letter-spacing:0.08em;
                  color:${VIZ_COLORS.faint};margin-bottom:8px">
        ${dots} STEP ${cur + 1} OF ${regions.length}
        &nbsp;&middot;&nbsp; LINES ${r.from}${r.to > r.from ? "&ndash;" + r.to : ""}
        ${lo > 1 ? "&nbsp;&middot;&nbsp; file continues above" : ""}
      </div>
      <div style="font-family:var(--font-mono);font-size:12px;line-height:1.65;
                  background:${VIZ_COLORS.panel};border:1px solid ${VIZ_COLORS.grid};
                  border-radius:4px;padding:8px 0;overflow-x:auto;margin-bottom:12px">${code}</div>
      <div class="viz-note">
        <div style="color:${VIZ_COLORS.high};font-weight:600;margin-bottom:6px">${r.title}</div>
        <div>${r.body}</div>
        ${r.readAs ? `<div style="margin-top:8px;color:${VIZ_COLORS.clk}">
            <b>Read it as:</b> &ldquo;${r.readAs}&rdquo;</div>` : ""}
      </div>`;
  }

  vizControls(root, [
    { type: "button", label: "‹ BACK", onClick: () => { cur = Math.max(0, cur - 1); draw(); } },
    { type: "button", label: "NEXT ›", onClick: () => { cur = Math.min(regions.length - 1, cur + 1); draw(); } },
    { type: "button", label: "↺ START", onClick: () => { cur = 0; draw(); } },
  ]);
  draw();
};

/* ============================================================
   samplingAlias — M09.2. The samples of a sine above fs/2 are, number
   for number, the samples of a different sine below it. Prose can state
   that; watching the two curves pass through the same dots is what
   makes it impossible to un-know. PLAY sweeps the frequency so the
   alias can be seen walking back down as the signal goes up.
   ============================================================ */
VIZ_RENDERERS.samplingAlias = function (root, cfg) {
  let f = 0.70;                       // signal frequency, in units of fs
  const N = 20;
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const W = 620, H = 200, padL = 20, padR = 12, mid = 100, amp = 70;
    const sx = (t) => padL + (t / N) * (W - padL - padR);
    const above = f > 0.5;
    const fa = above ? 1 - f : f;
    const curve = (freq, sign) => {
      let d = "";
      for (let i = 0; i <= 600; i++) {
        const t = (i / 600) * N;
        d += `${i ? "L" : "M"}${sx(t).toFixed(1)},${(mid - sign * amp * Math.sin(2 * Math.PI * freq * t)).toFixed(1)}`;
      }
      return d;
    };
    let stems = "";
    for (let n = 0; n <= N; n++) {
      const y = mid - amp * Math.sin(2 * Math.PI * f * n);
      stems += `<line x1="${sx(n)}" y1="${mid}" x2="${sx(n)}" y2="${y.toFixed(1)}" stroke="${VIZ_COLORS.high}" stroke-width="1.2"/>
                <circle cx="${sx(n)}" cy="${y.toFixed(1)}" r="3.4" fill="${VIZ_COLORS.high}"/>`;
    }
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="viz-svg">
        <line x1="${padL}" y1="${mid}" x2="${W - padR}" y2="${mid}" stroke="${VIZ_COLORS.grid}"/>
        <path d="${curve(f, 1)}" fill="none" stroke="${VIZ_COLORS.dim}" stroke-width="1.1" opacity="0.75"/>
        ${above ? `<path d="${curve(fa, -1)}" fill="none" stroke="${VIZ_COLORS.warn}" stroke-width="1.8"/>` : ""}
        ${stems}
      </svg>
      <div class="viz-note">
        <span style="color:${VIZ_COLORS.dim}">grey</span> the real signal &nbsp;&middot;&nbsp;
        <span style="color:${VIZ_COLORS.high}">green</span> the samples you actually have
        ${above ? `&nbsp;&middot;&nbsp; <span style="color:${VIZ_COLORS.warn}">orange</span> what those samples look like` : ""}
        <br><br>
        Signal at <b>${f.toFixed(2)}&middot;fs</b>.
        ${above
          ? `<b style="color:${VIZ_COLORS.bad}">Above fs/2.</b> The samples are identical, number for number,
             to those of a sine at <b style="color:${VIZ_COLORS.warn}">${fa.toFixed(2)}&middot;fs</b>. Nothing
             downstream can tell which one was really there &mdash; the information that would have
             distinguished them was never captured. That is why the anti-alias filter has to come
             <em>before</em> the sampler, and why no amount of processing afterwards can repair it.`
          : `<b style="color:${VIZ_COLORS.high}">Below fs/2.</b> Only one sine this slow fits through these
             dots, so the samples describe the signal completely. Push the frequency past 0.50 and watch a
             second, slower sine appear that fits them just as well.`}
      </div>`;
  }

  vizPlayback(root, {
    intervalMs: 110,
    onTick: () => { f = f >= 0.97 ? 0.03 : Math.round((f + 0.01) * 100) / 100; draw(); },
    onReset: () => { f = 0.70; draw(); },
    extraControls: [
      { type: "slider", label: "frequency", min: 0.03, max: 0.97, step: 0.01, value: f,
        fmt: (v) => v.toFixed(2) + " fs", onChange: (v) => { f = v; draw(); } },
    ],
  });
  draw();
};

/* ============================================================
   convolutionSlide — M09.3. Convolution as the thing it mechanically
   is: a short list of weights sliding along a signal, multiplied and
   summed at each stop. Every product is written out so the output
   sample can be checked by hand, because "flip and slide" described in
   words is where most people lose the thread.
   ============================================================ */
VIZ_RENDERERS.convolutionSlide = function (root, cfg) {
  const X = [0, 0, 1, 3, 2, 4, 1, 0, 0, 2, 0, 0];
  const KERNELS = [
    { name: "SMOOTH [1,2,1]", h: [1, 2, 1], what: "a weighted average of three neighbours. Bumps spread and soften" },
    { name: "DIFFERENCE [1,-1]", h: [1, -1], what: "each sample minus the one before. Flat regions vanish; only changes survive" },
    { name: "ECHO [1,0,0,1]", h: [1, 0, 0, 1], what: "the signal plus a copy of itself three samples late" },
  ];
  let k = 0, n = 5;
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  const yAt = (h, i) => h.reduce((a, c, j) => a + c * (i - j >= 0 ? X[i - j] : 0), 0);

  function draw() {
    const h = KERNELS[k].h;
    const cw = 44, x0 = 96, W = x0 + X.length * cw + 10;
    const cell = (i, y, text, colour, bg) =>
      `<rect x="${x0 + i * cw + 2}" y="${y}" width="${cw - 4}" height="26" rx="3" fill="${bg}" stroke="${VIZ_COLORS.grid}"/>
       <text x="${x0 + i * cw + cw / 2}" y="${y + 18}" text-anchor="middle" class="viz-tick" fill="${colour}"
             style="font-size:12px">${text}</text>`;
    let rows = "";
    X.forEach((v, i) => {
      const used = i <= n && i > n - h.length;
      rows += cell(i, 22, v, used ? VIZ_COLORS.text : VIZ_COLORS.dim, used ? "rgba(79,184,255,0.16)" : "transparent");
    });
    h.forEach((c, j) => { if (n - j >= 0) rows += cell(n - j, 62, c, VIZ_COLORS.warn, "rgba(255,180,84,0.14)"); });
    X.forEach((_, i) => {
      rows += cell(i, 116, i <= n ? yAt(h, i) : "", i === n ? VIZ_COLORS.high : VIZ_COLORS.text,
                   i === n ? "rgba(57,255,159,0.18)" : "transparent");
    });
    const terms = h.map((c, j) => `${c}&times;${n - j >= 0 ? X[n - j] : 0}`).join(" + ");
    wrap.innerHTML = `
      <svg viewBox="0 0 ${W} 156" class="viz-svg">
        <text x="${x0 - 10}" y="40" text-anchor="end" class="viz-tick" fill="${VIZ_COLORS.dim}">input x[n]</text>
        <text x="${x0 - 10}" y="80" text-anchor="end" class="viz-tick" fill="${VIZ_COLORS.warn}">kernel h</text>
        <text x="${x0 - 10}" y="134" text-anchor="end" class="viz-tick" fill="${VIZ_COLORS.high}">output y[n]</text>
        ${X.map((_, i) => `<text x="${x0 + i * cw + cw / 2}" y="14" text-anchor="middle" class="viz-tick"
                                  fill="${VIZ_COLORS.faint}">${i}</text>`).join("")}
        ${rows}
      </svg>
      <div class="viz-note">
        <b>y[${n}]</b> = ${terms} = <b style="color:${VIZ_COLORS.high}">${yAt(h, n)}</b>
        <br><br>
        The kernel sits <em>backwards</em> under the signal: its first weight is under the newest sample,
        its last under the oldest. That reversal is the "flip" in flip-and-slide, and it falls straight
        out of the hardware &mdash; a delay line holds the newest sample at tap 0 and older ones further
        along. Multiply each pair, add them up, write one output, then everything moves one place.
        <br><br>
        This kernel is ${KERNELS[k].what}. It is the same structure in every case; only the numbers in the
        orange row change. That is the whole of a FIR filter, and Module 11 builds exactly this.
      </div>`;
  }

  vizPlayback(root, {
    intervalMs: 900,
    onTick: () => { n = n >= X.length - 1 ? 0 : n + 1; draw(); },
    onReset: () => { n = 0; draw(); },
    extraControls: KERNELS.map((kk, i) => ({
      type: "button", label: kk.name, onClick: () => { k = i; draw(); },
    })),
  });
  draw();
};

/* ============================================================
   poleZero — M09.5 and 9.6. A pair of poles on the z-plane beside the
   impulse response they produce. The claim under test is "stable if
   and only if every pole is inside the unit circle"; dragging the
   radius through 1.00 and watching the response stop decaying, then
   start growing, is that sentence as an experience.
   ============================================================ */
VIZ_RENDERERS.poleZero = function (root, cfg) {
  let r = 0.90, deg = 45;
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  function draw() {
    const th = (deg * Math.PI) / 180, M = 48;
    // y[n] = 2r cos(th) y[n-1] - r^2 y[n-2] + x[n], impulse in.
    const hh = [];
    let y1 = 0, y2 = 0;
    for (let n = 0; n < M; n++) {
      const y = 2 * r * Math.cos(th) * y1 - r * r * y2 + (n === 0 ? 1 : 0);
      hh.push(y); y2 = y1; y1 = y;
    }
    const peak = Math.max(1e-9, ...hh.map(Math.abs));
    const cx = 105, cy = 105, R = 78;
    const px = cx + r * R * Math.cos(th), py = cy - r * R * Math.sin(th), qy = cy + r * R * Math.sin(th);
    const state = r < 0.9995 ? "stable" : r <= 1.0005 ? "marginal" : "unstable";
    const col = state === "stable" ? VIZ_COLORS.high : state === "marginal" ? VIZ_COLORS.warn : VIZ_COLORS.bad;
    const cross = (x, y) => `<path d="M${x - 5},${y - 5}L${x + 5},${y + 5}M${x - 5},${y + 5}L${x + 5},${y - 5}"
                                   stroke="${col}" stroke-width="2.2"/>`;
    const X0 = 240, PW = 360, mid = 105;
    let stems = "";
    hh.forEach((v, n) => {
      const x = X0 + (n / (M - 1)) * PW, y = mid - (v / peak) * 78;
      stems += `<line x1="${x.toFixed(1)}" y1="${mid}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="1.3"/>
                <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="${col}"/>`;
    });
    const tau = r < 1 ? -1 / Math.log(r) : NaN;
    wrap.innerHTML = `
      <svg viewBox="0 0 620 210" class="viz-svg">
        <line x1="${cx - R - 14}" y1="${cy}" x2="${cx + R + 14}" y2="${cy}" stroke="${VIZ_COLORS.grid}"/>
        <line x1="${cx}" y1="${cy - R - 14}" x2="${cx}" y2="${cy + R + 14}" stroke="${VIZ_COLORS.grid}"/>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${VIZ_COLORS.dim}" stroke-dasharray="4 3"/>
        <text x="${cx + R + 4}" y="${cy - 4}" class="viz-tick" fill="${VIZ_COLORS.faint}">1</text>
        <text x="${cx}" y="14" text-anchor="middle" class="viz-tick" fill="${VIZ_COLORS.faint}">z-plane</text>
        ${cross(px, py)}${deg > 0 && deg < 180 ? cross(px, qy) : ""}
        <line x1="${X0}" y1="${mid}" x2="${X0 + PW}" y2="${mid}" stroke="${VIZ_COLORS.grid}"/>
        <text x="${X0}" y="14" class="viz-tick" fill="${VIZ_COLORS.faint}">impulse response, first ${M} samples</text>
        ${stems}
      </svg>
      <div class="viz-note">
        Poles at radius <b>${r.toFixed(2)}</b>, angle &plusmn;<b>${deg}&deg;</b> &nbsp;&middot;&nbsp;
        <b style="color:${col}">${state === "stable" ? "STABLE" : state === "marginal" ? "MARGINAL" : "UNSTABLE"}</b>
        <br><br>
        ${state === "stable"
          ? `Inside the unit circle. Every sample the response shrinks by a factor of ${r.toFixed(2)}, so it
             dies away &mdash; to 1/e of its size in about <b>${tau.toFixed(1)} samples</b>. The nearer the
             pole sits to the circle, the longer it rings.`
          : state === "marginal"
            ? `Exactly on the unit circle. The response neither decays nor grows: one impulse in, and it
               rings at the same amplitude for ever. This is an oscillator, not a filter.`
            : `Outside the unit circle. Every sample the response GROWS by a factor of ${r.toFixed(2)}. In
               hardware that means the registers overflow within a few dozen clocks, whatever the input.
               No input caused this; the feedback alone did.`}
        The angle sets the ringing frequency: &plusmn;${deg}&deg; is <b>${(deg / 360).toFixed(3)}&middot;fs</b>,
        because one full turn of the circle is one whole sample rate.
      </div>`;
  }

  vizControls(root, [
    { type: "slider", label: "pole radius", min: 0.5, max: 1.1, step: 0.01, value: r,
      fmt: (v) => v.toFixed(2), onChange: (v) => { r = v; draw(); } },
    { type: "slider", label: "pole angle", min: 0, max: 180, step: 5, value: deg,
      fmt: (v) => v + "°", onChange: (v) => { deg = v; draw(); } },
  ]);
  draw();
};

/* ============================================================
   freqProbe — M09.4. "Frequency response" made literal: put one sine
   into a real three-tap filter and look at what comes out. It is the
   same frequency, a different size, and shifted in time -- and those
   last two are all a linear filter can ever do to a sine. The curve on
   the right is nothing more than this measurement repeated at every
   frequency.
   ============================================================ */
VIZ_RENDERERS.freqProbe = function (root, cfg) {
  const h = [0.25, 0.5, 0.25];
  let f = 0.15, phase = 0;
  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const gainAt = (ff) => {
    let re = 0, im = 0;
    h.forEach((c, k) => { re += c * Math.cos(-2 * Math.PI * ff * k); im += c * Math.sin(-2 * Math.PI * ff * k); });
    return Math.hypot(re, im);
  };

  function draw() {
    const N = 40, X0 = 14, PW = 340, mid = 95, amp = 62;
    const xin = (n) => Math.sin(2 * Math.PI * f * n + phase);
    const yout = (n) => h.reduce((a, c, k) => a + c * xin(n - k), 0);
    const path = (fn) => {
      let d = "";
      for (let i = 0; i <= 400; i++) {
        const n = (i / 400) * N;
        d += `${i ? "L" : "M"}${(X0 + (n / N) * PW).toFixed(1)},${(mid - amp * fn(n)).toFixed(1)}`;
      }
      return d;
    };
    const g = gainAt(f);
    const C0 = 400, CW = 200, cyTop = 30, cyBot = 160;
    let curve = "";
    for (let i = 0; i <= 100; i++) {
      const ff = (i / 100) * 0.5;
      curve += `${i ? "L" : "M"}${(C0 + (ff / 0.5) * CW).toFixed(1)},${(cyBot - gainAt(ff) * (cyBot - cyTop)).toFixed(1)}`;
    }
    const mx = C0 + (f / 0.5) * CW, my = cyBot - g * (cyBot - cyTop);
    wrap.innerHTML = `
      <svg viewBox="0 0 620 190" class="viz-svg">
        <line x1="${X0}" y1="${mid}" x2="${X0 + PW}" y2="${mid}" stroke="${VIZ_COLORS.grid}"/>
        <path d="${path(xin)}" fill="none" stroke="${VIZ_COLORS.dim}" stroke-width="1.3"/>
        <path d="${path(yout)}" fill="none" stroke="${VIZ_COLORS.high}" stroke-width="1.9"/>
        <text x="${X0}" y="14" class="viz-tick" fill="${VIZ_COLORS.faint}">grey in, green out &mdash; filter [1,2,1]/4</text>
        <line x1="${C0}" y1="${cyBot}" x2="${C0 + CW}" y2="${cyBot}" stroke="${VIZ_COLORS.grid}"/>
        <line x1="${C0}" y1="${cyTop}" x2="${C0}" y2="${cyBot}" stroke="${VIZ_COLORS.grid}"/>
        <path d="${curve}" fill="none" stroke="${VIZ_COLORS.clk}" stroke-width="1.6"/>
        <line x1="${mx.toFixed(1)}" y1="${cyBot}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="${VIZ_COLORS.warn}" stroke-dasharray="3 3"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4.5" fill="${VIZ_COLORS.warn}"/>
        <text x="${C0}" y="14" class="viz-tick" fill="${VIZ_COLORS.faint}">gain at every frequency</text>
        <text x="${C0}" y="176" class="viz-tick" fill="${VIZ_COLORS.faint}">0</text>
        <text x="${C0 + CW}" y="176" text-anchor="end" class="viz-tick" fill="${VIZ_COLORS.faint}">fs/2</text>
      </svg>
      <div class="viz-note">
        Input at <b>${f.toFixed(2)}&middot;fs</b> &nbsp;&middot;&nbsp; gain
        <b style="color:${VIZ_COLORS.high}">${g.toFixed(3)}</b>
        (${g > 1e-4 ? (20 * Math.log10(g)).toFixed(1) + " dB" : "nothing left"})
        &nbsp;&middot;&nbsp; delay <b>1.0 sample</b>
        <br><br>
        The output is a sine at <em>exactly the same frequency</em>. A linear filter cannot create a new
        one. All it can do is change the size and slide it in time &mdash; and here the slide is one sample
        at every frequency, which is what "linear phase" means and why a symmetric kernel gives it.
        The blue curve is not a separate idea: it is this one measurement, repeated across the band, with
        the orange dot marking where you are. At fs/2 the three taps see +1, &minus;1, +1 and cancel
        exactly, which is why the curve ends on zero.
      </div>`;
  }

  vizPlayback(root, {
    intervalMs: 60,
    onTick: () => { phase += 0.18; draw(); },
    onReset: () => { phase = 0; f = 0.15; draw(); },
    extraControls: [
      { type: "slider", label: "input frequency", min: 0, max: 0.5, step: 0.01, value: f,
        fmt: (v) => v.toFixed(2) + " fs", onChange: (v) => { f = v; draw(); } },
    ],
  });
  draw();
};

/* ============================================================
   streamPipeline — M08. Back-pressure, with the data visible. Numbered
   items leave a producer, cross one register stage and reach a
   consumer that stalls three cycles in every five.

   Two wirings. Registering `ready` on its own -- the first thing
   everyone tries to fix the timing path -- means the producer learns
   of a stall one cycle late, and the item already in flight lands on a
   full register and is destroyed. A skid buffer adds exactly one spare
   slot to catch it. The count of lost items is the argument.
   ============================================================ */
VIZ_RENDERERS.streamPipeline = function (root, cfg) {
  let skid = false, cycle = 0, st;
  const wrap = document.createElement("div");
  root.appendChild(wrap);
  const consumerReady = (c) => c % 5 < 2;

  function reset() {
    cycle = 0;
    st = { main: null, spare: null, readySeen: true, next: 1, got: [], lost: [], note: "" };
  }
  function tick() {
    const cr = consumerReady(cycle);
    st.note = "";
    if (st.main !== null && cr) { st.got.push(st.main); st.main = null; }
    if (skid && st.main === null && st.spare !== null) { st.main = st.spare; st.spare = null; }
    if (st.readySeen) {
      const it = st.next++;
      if (st.main === null) st.main = it;
      else if (skid && st.spare === null) { st.spare = it; st.note = `item ${it} caught by the spare slot`; }
      else { st.lost.push(it); st.note = `item ${it} arrived at a full register and was destroyed`; }
    }
    // What the producer will believe NEXT cycle: one clock stale.
    st.readySeen = skid ? st.spare === null : cr;
    cycle++;
  }
  function run(n) { reset(); for (let i = 0; i < n; i++) tick(); }

  function draw() {
    const cr = consumerReady(cycle);
    const box = (x, label, val, colour, w) => `
      <rect x="${x}" y="46" width="${w || 86}" height="50" rx="5" fill="${VIZ_COLORS.panel}" stroke="${colour}"/>
      <text x="${x + (w || 86) / 2}" y="38" text-anchor="middle" class="viz-tick" fill="${VIZ_COLORS.dim}">${label}</text>
      <text x="${x + (w || 86) / 2}" y="78" text-anchor="middle" fill="${colour}"
            style="font-family:var(--font-mono);font-size:18px">${val === null ? "&middot;" : val}</text>`;
    const arrow = (x1, x2, on, lab) => `
      <line x1="${x1}" y1="71" x2="${x2}" y2="71" stroke="${on ? VIZ_COLORS.high : VIZ_COLORS.faint}" stroke-width="2"/>
      <text x="${(x1 + x2) / 2}" y="116" text-anchor="middle" class="viz-tick"
            fill="${on ? VIZ_COLORS.high : VIZ_COLORS.bad}">${lab}</text>`;
    wrap.innerHTML = `
      <svg viewBox="0 0 620 130" class="viz-svg">
        <text x="12" y="16" class="viz-tick" fill="${VIZ_COLORS.faint}">cycle ${cycle}</text>
        ${box(12, "PRODUCER", "#" + st.next, VIZ_COLORS.clk, 100)}
        ${arrow(112, 196, st.readySeen, st.readySeen ? "sees ready" : "sees stall")}
        ${box(196, "REGISTER", st.main, VIZ_COLORS.text)}
        ${skid ? box(296, "SPARE SLOT", st.spare, VIZ_COLORS.stretch) : ""}
        ${arrow(skid ? 382 : 282, 496, cr, cr ? "ready" : "STALLED")}
        ${box(496, "CONSUMER", st.got.length ? st.got[st.got.length - 1] : null, cr ? VIZ_COLORS.high : VIZ_COLORS.bad, 110)}
      </svg>
      <div class="viz-note">
        <div style="font-family:var(--font-mono);font-size:11.5px;margin-bottom:8px">
          received: <span style="color:${VIZ_COLORS.high}">${st.got.join(" ") || "&mdash;"}</span><br>
          lost: <b style="color:${st.lost.length ? VIZ_COLORS.bad : VIZ_COLORS.high}">${st.lost.length ? st.lost.join(" ") : "none"}</b>
          ${st.note ? `<br><span style="color:${VIZ_COLORS.warn}">${st.note}</span>` : ""}
        </div>
        ${skid
          ? `<b style="color:${VIZ_COLORS.high}">Skid buffer.</b> The producer still hears about a stall one
             cycle late, so one item is still already on its way when the stall begins. The difference is
             that it now has somewhere to land. Exactly one spare slot is enough, because exactly one item
             can be in flight &mdash; and <b>${st.lost.length} of ${st.next - 1}</b> have been lost.`
          : `<b style="color:${VIZ_COLORS.bad}">Ready registered, nothing else.</b> Putting a flip-flop on
             <code>ready</code> fixes the long combinational path, and it means the producer acts on what
             the consumer said <em>last</em> cycle. When a stall begins, one more item is already on its
             way, and it lands on a register that is still full. <b>${st.lost.length} of ${st.next - 1}</b>
             items destroyed so far, with no error anywhere &mdash; the stream is simply missing numbers.`}
      </div>`;
  }

  vizPlayback(root, {
    intervalMs: 800,
    onTick: () => { tick(); draw(); },
    onReset: () => { reset(); draw(); },
    extraControls: [
      { type: "toggle", label: "add the skid buffer", value: skid,
        onChange: (v) => { skid = v; run(12); draw(); } },
    ],
  });
  run(12);
  draw();
};

/* ============================================================
   checkTooEarly — M06.7. The commonest testbench mistake, replayed one
   event at a time: drive an input and check the output on the next
   line, with no wait between. The design has not run yet, so the check
   reads the answer to the PREVIOUS input.

   The detail worth showing rather than telling is that this does not
   fail every time. Where two consecutive answers happen to agree, the
   stale value is also the right one and the check passes by luck --
   which is exactly why the bug survives a casual look at the log.
   ============================================================ */
VIZ_RENDERERS.checkTooEarly = function (root, cfg) {
  const A = [0, 1, 1, 0, 1, 1];             // stimulus; the design is y = not a
  let waitFirst = false, step = 0, log;
  const wrap = document.createElement("div");
  root.appendChild(wrap);

  // Three events per vector: drive, (time passes | nothing), check.
  function build() {
    const ev = [];
    let y = "U";                            // what the design's output currently is
    A.forEach((a, i) => {
      ev.push({ i, kind: "drive", text: `a <= '${a}';`, y });
      const fresh = a ? 0 : 1;
      if (waitFirst) { y = fresh; ev.push({ i, kind: "wait", text: "wait for 1 ns;", y }); }
      const seen = y, ok = String(seen) === String(fresh);
      ev.push({ i, kind: "check", text: `check(y = '${fresh}');`, y: seen, ok,
                lucky: ok && !waitFirst });
      if (!waitFirst) y = fresh;            // the design runs only once the process yields
    });
    return ev;
  }

  function draw() {
    log = build();
    const upto = Math.min(step, log.length - 1);
    const cur = log[upto];
    const done = log.slice(0, upto + 1).filter((e) => e.kind === "check");
    const fails = done.filter((e) => !e.ok).length, lucky = done.filter((e) => e.lucky).length;
    const lo = Math.max(0, upto - 5);
    const rows = log.slice(lo, upto + 1).map((e, k) => {
      const on = lo + k === upto;
      const col = e.kind !== "check" ? VIZ_COLORS.text : e.ok ? VIZ_COLORS.high : VIZ_COLORS.bad;
      return `<tr class="${on ? "hot" : ""}">
        <td style="color:${VIZ_COLORS.faint}">${e.i}</td>
        <td style="color:${col};white-space:pre">${esc(e.text)}</td>
        <td>${e.y}</td>
        <td style="color:${col}">${e.kind !== "check" ? "" : e.ok ? (e.lucky ? "PASS (by luck)" : "PASS") : "FAIL"}</td>
      </tr>`;
    }).join("");
    wrap.innerHTML = `
      <table class="viz-table">
        <tr><th>vector</th><th>testbench line</th><th>y, as the testbench sees it</th><th>verdict</th></tr>
        ${rows}
      </table>
      <div class="viz-note">
        <b>${done.length}</b> checked &nbsp;&middot;&nbsp;
        <b style="color:${fails ? VIZ_COLORS.bad : VIZ_COLORS.high}">${fails} false failure${fails === 1 ? "" : "s"}</b>
        ${lucky ? `&nbsp;&middot;&nbsp; <b style="color:${VIZ_COLORS.warn}">${lucky} passed by luck</b>` : ""}
        <br><br>
        ${waitFirst
          ? `<b style="color:${VIZ_COLORS.high}">Waiting first.</b> <code>wait for 1 ns</code> suspends the
             testbench process, and suspending is what lets the design's own processes run. By the time the
             check executes, <code>y</code> holds the answer to <em>this</em> input. The design is
             <code>y &lt;= not a</code> and it was correct all along.`
          : `<b style="color:${VIZ_COLORS.bad}">Checking on the very next line.</b> A signal assignment does
             not take effect until the process that made it stops and lets the simulator move on. The check
             runs before that, so it reads the answer to the <em>previous</em> input &mdash;
             ${cur.kind === "check" && cur.lucky
                ? `and here that stale answer happens to equal the right one, so it passes. That is not the
                   design being correct. It is two consecutive answers agreeing.`
                : `a correct design, reported as broken. The first check reads <code>'U'</code> because
                   nothing has run at all yet.`}`}
      </div>`;
  }

  vizPlayback(root, {
    intervalMs: 900,
    onTick: () => { step = step >= build().length - 1 ? 0 : step + 1; draw(); },
    onReset: () => { step = 0; draw(); },
    extraControls: [
      { type: "toggle", label: "wait before checking", value: waitFirst,
        onChange: (v) => { waitFirst = v; step = build().length - 1; draw(); } },
    ],
  });
  step = build().length - 1;       // arrive on the full picture, not an empty table
  draw();
};
