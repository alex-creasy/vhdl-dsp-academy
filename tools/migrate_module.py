#!/usr/bin/env python3
"""
migrate_module.py — convert a legacy app.js module object into the v2 block schema.

    python tools/migrate_module.py m02 [m03 ...]
    python tools/migrate_module.py --all

WHY A SCRIPT AND NOT BY HAND
----------------------------
Nineteen modules of prose, code listings, callouts and quizzes is exactly
the volume at which hand-transcription starts silently dropping sentences.
A converter makes the transformation mechanical and, crucially, repeatable:
if the schema changes, re-run it rather than re-checking 19 files by eye.

tools/verify_migration.py then diffs the visible text of the result against
the original, so anything the converter drops is caught rather than trusted.

WHAT IT DOES
------------
Splits each of theoryHTML / examplesHTML / courseworkHTML into typed blocks:

    <h2>...</h2>                     -> heading
    <div class="callout ...">        -> callout (tone + label)
    <div class="file-ref">           -> fileRef
    <div class="checklist">          -> checklist (ids from data-item)
    button + reveal-box              -> solution
    <div style=...><svg>             -> figure
    <p>/<ol>/<ul> runs               -> prose
    ${codeBlock("n", `src`)}         -> code  (file: if found on disk)
    ${viz("kind", cfg, opts)}        -> viz
    ${runCommandsWidget("key", ...)} -> run

Code listings that have a real .vhd on disk become { file: "..." } so the
app reads the single on-disk copy. Only genuinely inline snippets keep
their source text.
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_JS = os.path.join(ROOT, "app.js")
OUT_DIR = os.path.join(ROOT, "src", "content")

GROUPS = {
    **{f"m{i:02d}": "FOUNDATIONS" for i in range(1, 5)},
    **{f"m{i:02d}": "DSP CORE" for i in range(5, 11)},
    **{f"m{i:02d}": "INTEGRATION" for i in range(11, 15)},
    "m15": "CAPSTONE",
    **{f"m{i:02d}": "EMBEDDED INTERFACES" for i in range(16, 21)},
}


# ---------------------------------------------------------------- disk index

def vhd_index():
    """basename -> repo-relative path for every .vhd on disk."""
    idx = {}
    for dirpath, _, files in os.walk(os.path.join(ROOT, "modules")):
        for f in files:
            if f.endswith(".vhd"):
                rel = os.path.relpath(os.path.join(dirpath, f), ROOT).replace("\\", "/")
                idx.setdefault(f, []).append(rel)
    return idx


VHD = vhd_index()


def resolve_vhd(name, module_id):
    """Prefer a file inside this module's own folder when the name is ambiguous."""
    hits = VHD.get(name, [])
    if not hits:
        return None
    if len(hits) == 1:
        return hits[0]
    num = module_id[1:]
    for h in hits:
        if re.match(rf"modules/{num}-", h):
            return h
    return sorted(hits)[0]


# ------------------------------------------------------------- js scanning

def find_matching(s, i, open_ch, close_ch):
    """Index just past the close of a bracket opened at s[i], honouring
    nested brackets, quotes and template literals."""
    depth = 0
    while i < len(s):
        c = s[i]
        if c == "\\":
            i += 2
            continue
        if c in ("'", '"'):
            q = c
            i += 1
            while i < len(s) and s[i] != q:
                i += 2 if s[i] == "\\" else 1
            i += 1
            continue
        if c == "`":
            i += 1
            while i < len(s):
                if s[i] == "\\":
                    i += 2
                    continue
                if s[i] == "$" and i + 1 < len(s) and s[i + 1] == "{":
                    i = find_matching(s, i + 1, "{", "}")
                    continue
                if s[i] == "`":
                    break
                i += 1
            i += 1
            continue
        if c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    raise ValueError("unbalanced %s at %d" % (open_ch, i))


def module_source(app, mid):
    """The `const MNN = { ... };` object literal text."""
    name = "M" + mid[1:]
    m = re.search(rf"^const {name} = \{{", app, re.M)
    if not m:
        raise SystemExit(f"{mid}: not found in app.js")
    end = find_matching(app, m.end() - 1, "{", "}")
    return app[m.end() - 1 : end]


def field_template(obj, field):
    """Contents of `field: ` ... ` ` (a template literal)."""
    m = re.search(rf"\b{field}:\s*`", obj)
    if not m:
        return ""
    i = m.end()
    out = []
    while i < len(obj):
        c = obj[i]
        if c == "\\":
            out.append(obj[i : i + 2]); i += 2; continue
        if c == "$" and obj[i + 1 : i + 2] == "{":
            j = find_matching(obj, i + 1, "{", "}")
            out.append(obj[i:j]); i = j; continue
        if c == "`":
            break
        out.append(c); i += 1
    return "".join(out)


def split_args(s):
    """Top-level comma split of an argument list."""
    args, depth, i, start = [], 0, 0, 0
    while i < len(s):
        c = s[i]
        if c == "\\":
            i += 2; continue
        if c in "([{":
            j = find_matching(s, i, c, {"(": ")", "[": "]", "{": "}"}[c])
            i = j; continue
        if c in ("'", '"', "`"):
            q = c; i += 1
            while i < len(s):
                if s[i] == "\\": i += 2; continue
                if q == "`" and s[i] == "$" and s[i+1:i+2] == "{":
                    i = find_matching(s, i + 1, "{", "}"); continue
                if s[i] == q: break
                i += 1
            i += 1; continue
        if c == "," and depth == 0:
            args.append(s[start:i]); start = i + 1
        i += 1
    args.append(s[start:])
    return [a.strip() for a in args if a.strip()]


def js_string(lit):
    """Decode a JS string/template literal to its text."""
    lit = lit.strip()
    if not lit:
        return ""
    q = lit[0]
    if q in ("'", '"', "`"):
        inner = lit[1:-1] if lit[-1] == q else lit[1:]
    else:
        inner = lit
    return inner.replace("\\`", "`").replace("\\'", "'").replace('\\"', '"').replace("\\\\", "\\")


# ---------------------------------------------------------------- emitting

def ts_str(s):
    """A TS template literal for arbitrary text."""
    return "`" + s.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"


def ts_plain(s):
    """A TS double-quoted string."""
    return json.dumps(s, ensure_ascii=False)


def clean_html(h):
    h = re.sub(r"\n\s*\n\s*\n+", "\n\n", h)
    return h.strip()


def dedent_html(h):
    """Strip the uniform leading indentation app.js used inside its literals."""
    lines = [l for l in h.split("\n")]
    body = [l for l in lines if l.strip()]
    if not body:
        return h.strip()
    pad = min(len(l) - len(l.lstrip()) for l in body)
    return "\n".join(l[pad:] if len(l) >= pad else l for l in lines).strip()


# ------------------------------------------------------- HTML -> blocks

TAG_RE = re.compile(r"<(h2|h3|p|ol|ul|table|button|div|svg|pre)\b", re.I)


def close_tag(html, i, tag):
    """Index just past the matching close tag for the element opening at i."""
    depth = 0
    pat = re.compile(rf"<(/?){tag}\b", re.I)
    pos = i
    while True:
        m = pat.search(html, pos)
        if not m:
            return len(html)
        if m.group(1):
            depth -= 1
            if depth == 0:
                end = html.find(">", m.end())
                return len(html) if end == -1 else end + 1
        else:
            # self-closing?
            gt = html.find(">", m.end())
            if gt != -1 and html[gt - 1] == "/":
                if depth == 0:
                    return gt + 1
            else:
                depth += 1
        pos = m.end()


def strip_tags(h):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h)).strip()


ENTITIES = {"&lt;": "<", "&gt;": ">", "&amp;": "&", "&nbsp;": " ", "&quot;": '"',
            "&times;": "×", "&middot;": "·", "&mdash;": "—", "&ndash;": "–",
            "&hellip;": "…", "&rarr;": "→", "&larr;": "←", "&deg;": "°"}


def text_of(h):
    """Plain text for fields the UI renders as text, not HTML.

    Headings, callout labels, checklist labels and file notes all go into
    JSX as {value}, so an entity like &gt; would show up literally on the
    page. Decode them here; prose keeps its entities because it really is
    rendered as HTML.
    """
    t = strip_tags(h)
    for k, v in ENTITIES.items():
        t = t.replace(k, v)
    return re.sub(r"&amp;", "&", t)


def parse_callout(el):
    cls = re.search(r'class="callout([^"]*)"', el)
    tone_raw = (cls.group(1) if cls else "").strip()
    tone = {"": "note", "warn": "warn", "foundation": "foundation", "stretch": "stretch"}.get(
        tone_raw, "note"
    )
    lab = re.search(r'<span class="callout-label">(.*?)</span>', el, re.S)
    label = text_of(lab.group(1)) if lab else None
    body = el
    if lab:
        body = body[: lab.start()] + body[lab.end() :]
    body = re.sub(r'^<div class="callout[^"]*">', "", body.strip())
    body = re.sub(r"</div>$", "", body.strip())
    b = {"kind": "callout", "tone": tone, "html": dedent_html(body)}
    if label:
        b["label"] = label.strip()
    return b


def parse_fileref(el):
    """
    The v1 markup is a run of "Label: <b>path</b>" segments separated by
    <br>, sometimes with a trailing parenthetical:

        Skeleton to edit: <b>a.vhd</b><br>
        Self-checking testbench (don't edit): <b>b.vhd</b><br>
        Also needed: <b>c.vhd</b> and <b>d.vhd</b> (compile these too)

    Every word of that is authored text, so the whole of each segment
    minus its paths becomes that segment's note. Extra paths in a segment
    are listed without a note rather than repeating it, which keeps the
    word count exact -- verify_migration.py checks precisely that.
    """
    inner = re.sub(r'^<div class="file-ref">', "", el.strip())
    inner = re.sub(r"</div>\s*$", "", inner.strip())

    files, extra = [], []
    for seg in re.split(r"<br\s*/?>", inner):
        paths = [text_of(b) for b in re.findall(r"<b>(.*?)</b>", seg, re.S)]
        if not paths:
            # A segment with no path is still authored text, e.g.
            # "Also needed: both example files (compile all four together)".
            # It becomes the block's label rather than being dropped.
            t = text_of(seg).strip(" :;,—-")
            if t:
                extra.append(t)
            continue
        note = text_of(re.sub(r"<b>.*?</b>", " ", seg, flags=re.S)).strip(" :;,—-")
        for i, p in enumerate(paths):
            f = {"path": p}
            if i == 0 and note:
                f["note"] = note
            files.append(f)
    if not files:
        return None
    b = {"kind": "fileRef", "files": files}
    if extra:
        b["label"] = " ".join(extra)
    return b


def parse_checklist(el):
    items = []
    for m in re.finditer(
        r'<span class="check-box" data-item="([a-z0-9_]+)"></span><span>(.*?)</span>', el, re.S
    ):
        items.append({"id": m.group(1), "label": text_of(m.group(2))})
    return {"kind": "checklist", "items": items} if items else None


def html_blocks(html, mid):
    """Split one tab's HTML (with ${...} already replaced by markers) into blocks."""
    blocks, i, prose = [], 0, []

    def flush():
        if prose:
            joined = clean_html("\n".join(prose))
            if strip_tags(joined):
                blocks.append({"kind": "prose", "html": dedent_html(joined)})
            prose.clear()

    while i < len(html):
        m = TAG_RE.search(html, i)
        if not m:
            prose.append(html[i:]); break
        prose.append(html[i : m.start()])
        tag = m.group(1).lower()
        end = close_tag(html, m.start(), tag)
        el = html[m.start() : end]

        if tag in ("h2", "h3"):
            flush()
            blocks.append({"kind": "heading", "level": 2 if tag == "h2" else 3,
                           "text": text_of(el)})
        elif tag == "div" and 'class="callout' in el[:60]:
            flush(); blocks.append(parse_callout(el))
        elif tag == "div" and 'class="file-ref"' in el[:60]:
            flush()
            b = parse_fileref(el)
            if b: blocks.append(b)
        elif tag == "div" and 'class="checklist"' in el[:60]:
            flush()
            b = parse_checklist(el)
            if b: blocks.append(b)
        elif tag == "div" and 'class="reveal-box' in el[:60]:
            flush()
            paths = [strip_tags(x) for x in re.findall(r"<b>(.*?)</b>", el, re.S)]
            # Keep the original wording. Only the <b>path</b> is lifted out
            # into `files`; everything else the author wrote stays, so the
            # migration doesn't quietly replace their prose with a canned line.
            body = re.sub(r'^<div class="reveal-box[^"]*"[^>]*>', "", el.strip())
            body = re.sub(r"</div>\s*$", "", body.strip())
            body = re.sub(r"<b>.*?</b>", "", body, flags=re.S)
            txt = strip_tags(body).strip(" —-:;,")
            blocks.append({
                "kind": "solution",
                "html": f"<p>{txt}</p>" if txt else
                        "<p>Try the exercise yourself first — this is here for after, or if you get stuck.</p>",
                "files": paths,
            })
        elif tag == "button":
            flush()  # the SHOW/HIDE SOLUTION button; the reveal-box carries the content
        elif tag == "div" or tag == "svg":
            # a styled figure wrapper, or a bare inline SVG
            if "<svg" in el:
                flush()
                svg = el if tag == "svg" else el
                blocks.append({"kind": "figure", "svg": dedent_html(svg)})
            else:
                prose.append(el)
        else:
            prose.append(el)
        i = end
    flush()
    return blocks


# --------------------------------------------------- ${...} interpolations

def parse_interp(expr, mid):
    """`${codeBlock(...)}` etc -> a block dict, or None if unrecognised."""
    inner = expr[2:-1].strip()
    m = re.match(r"(\w+)\s*\(", inner)
    if not m:
        return None
    fn = m.group(1)
    args = split_args(inner[m.end() : find_matching(inner, m.end() - 1, "(", ")") - 1])

    if fn == "codeBlock":
        name = js_string(args[0])
        source = js_string(args[1]) if len(args) > 1 else ""
        path = resolve_vhd(name, mid) if name.endswith(".vhd") else None
        if path:
            return {"kind": "code", "file": path, "lang": "vhdl"}
        return {"kind": "code", "name": name, "source": source.strip("\n"), "lang": "vhdl"}

    if fn == "viz":
        kind = js_string(args[0])
        cfg = args[1].strip() if len(args) > 1 else "{}"
        opts = args[2].strip() if len(args) > 2 else ""
        b = {"kind": "viz", "viz": kind, "_cfg": cfg or "{}"}
        for key in ("title", "caption"):
            mm = re.search(rf'{key}:\s*("(?:[^"\\]|\\.)*")', opts, re.S)
            if mm:
                b[key] = js_string(mm.group(1))
        return b

    if fn == "runCommandsWidget":
        return {
            "kind": "run",
            "exercise": js_string(args[0]),
            "label": js_string(args[1]) if len(args) > 1 else "Simulate this example",
        }
    return None


def tab_blocks(raw, mid):
    """Full pipeline for one tab: pull out ${...}, split HTML, reassemble in order."""
    parts, i = [], 0
    while i < len(raw):
        j = raw.find("${", i)
        if j == -1:
            parts.append(("html", raw[i:])); break
        parts.append(("html", raw[i:j]))
        k = find_matching(raw, j + 1, "{", "}")
        parts.append(("expr", raw[j:k]))
        i = k

    blocks = []
    for kind, text in parts:
        if kind == "html":
            blocks.extend(html_blocks(text, mid))
        else:
            b = parse_interp(text, mid)
            if b:
                blocks.append(b)
            else:
                print(f"    ! unrecognised interpolation: {text[:70]}")
    return blocks


# ------------------------------------------------------------------- quiz

def parse_quiz(obj):
    m = re.search(r"\bquiz:\s*\[", obj)
    if not m:
        return []
    end = find_matching(obj, m.end() - 1, "[", "]")
    body = obj[m.end() : end - 1]
    out = []
    for item in split_args(body):
        item = item.strip()
        if not item.startswith("{"):
            continue
        q = re.search(r'\bq:\s*("(?:[^"\\]|\\.)*")', item, re.S)
        opts_m = re.search(r"\boptions:\s*\[", item)
        cor = re.search(r"\bcorrect:\s*(\d+)", item)
        if not (q and opts_m and cor):
            continue
        oend = find_matching(item, opts_m.end() - 1, "[", "]")
        options = [js_string(a) for a in split_args(item[opts_m.end() : oend - 1])]
        out.append({"q": js_string(q.group(1)), "options": options, "correct": int(cor.group(1))})
    return out


# ---------------------------------------------------------------- rendering

def render_block(b, ind="    "):
    k = b["kind"]
    p = ind + "  "
    if k == "prose":
        return f'{ind}{{ kind: "prose", html: {ts_str(b["html"])} }},'
    if k == "heading":
        return f'{ind}{{ kind: "heading", level: {b["level"]}, text: {ts_plain(b["text"])} }},'
    if k == "callout":
        lab = f'\n{p}label: {ts_plain(b["label"])},' if b.get("label") else ""
        return (f'{ind}{{\n{p}kind: "callout",\n{p}tone: {ts_plain(b["tone"])},{lab}'
                f'\n{p}html: {ts_str(b["html"])},\n{ind}}},')
    if k == "code":
        if b.get("file"):
            return f'{ind}{{ kind: "code", file: {ts_plain(b["file"])}, lang: "vhdl" }},'
        return (f'{ind}{{\n{p}kind: "code",\n{p}name: {ts_plain(b["name"])},\n{p}lang: "vhdl",'
                f'\n{p}source: {ts_str(b["source"])},\n{ind}}},')
    if k == "viz":
        extra = "".join(f'\n{p}{key}: {ts_plain(b[key])},' for key in ("title", "caption") if b.get(key))
        return (f'{ind}{{\n{p}kind: "viz",\n{p}viz: {ts_plain(b["viz"])},'
                f'\n{p}config: {b["_cfg"]},{extra}\n{ind}}},')
    if k == "figure":
        return f'{ind}{{ kind: "figure", svg: {ts_str(b["svg"])} }},'
    if k == "fileRef":
        items = "".join(
            f'\n{p}  {{ path: {ts_plain(f["path"])}'
            + (f', note: {ts_plain(f["note"])}' if f.get("note") else "")
            + " },"
            for f in b["files"]
        )
        lab = f'\n{p}label: {ts_plain(b["label"])},' if b.get("label") else ""
        return f'{ind}{{\n{p}kind: "fileRef",{lab}\n{p}files: [{items}\n{p}],\n{ind}}},'
    if k == "run":
        return (f'{ind}{{ kind: "run", exercise: {ts_plain(b["exercise"])}, '
                f'label: {ts_plain(b["label"])} }},')
    if k == "checklist":
        items = "".join(
            f'\n{p}  {{ id: {ts_plain(i["id"])}, label: {ts_plain(i["label"])} }},'
            for i in b["items"]
        )
        return f'{ind}{{\n{p}kind: "checklist",\n{p}items: [{items}\n{p}],\n{ind}}},'
    if k == "solution":
        files = "".join(f"\n{p}  {ts_plain(f)}," for f in b["files"])
        return (f'{ind}{{\n{p}kind: "solution",\n{p}files: [{files}\n{p}],'
                f'\n{p}html: {ts_str(b["html"])},\n{ind}}},')
    raise ValueError("unknown block kind " + k)


def render_module(mid, meta, tabs, quiz):
    L = []
    L.append("/* ============================================================")
    L.append(f'   Module {mid[1:]} — {meta["title"]}')
    L.append("")
    L.append("   Generated from the legacy app.js by tools/migrate_module.py,")
    L.append("   then verified against the original by tools/verify_migration.py.")
    L.append("   Safe to hand-edit from here on; re-running the converter would")
    L.append("   overwrite it.")
    L.append("   ============================================================ */")
    L.append("")
    L.append('import type { ModuleInput } from "../schema";')
    L.append("")
    L.append(f"const {mid.upper()}: ModuleInput = {{")
    L.append(f'  id: {ts_plain(mid)},')
    L.append(f'  index: {int(mid[1:])},')
    L.append(f'  group: {ts_plain(GROUPS[mid])},')
    L.append(f'  title: {ts_plain(meta["title"])},')
    L.append(f'  tagline: {ts_plain(meta["tagline"])},')
    L.append("")
    for field, blocks in tabs.items():
        L.append(f"  {field}: [")
        for b in blocks:
            L.append(render_block(b))
        L.append("  ],")
        L.append("")
    L.append("  quiz: [")
    for q in quiz:
        L.append("    {")
        L.append(f'      q: {ts_plain(q["q"])},')
        L.append("      options: [")
        for o in q["options"]:
            L.append(f"        {ts_plain(o)},")
        L.append("      ],")
        L.append(f'      correct: {q["correct"]},')
        L.append("    },")
    L.append("  ],")
    L.append("};")
    L.append("")
    L.append(f"export default {mid.upper()};")
    L.append("")
    return "\n".join(L)


def migrate(mid):
    app = open(APP_JS, encoding="utf-8").read()
    obj = module_source(app, mid)
    title = js_string(re.search(r'\btitle:\s*("(?:[^"\\]|\\.)*")', obj).group(1))
    tagline = js_string(re.search(r'\btagline:\s*("(?:[^"\\]|\\.)*")', obj).group(1))
    tabs = {}
    for field, out in (("theoryHTML", "theory"), ("examplesHTML", "examples"),
                       ("courseworkHTML", "coursework")):
        tabs[out] = tab_blocks(field_template(obj, field), mid)
    quiz = parse_quiz(obj)
    ts = render_module(mid, {"title": title, "tagline": tagline}, tabs, quiz)
    path = os.path.join(OUT_DIR, f"{mid}.ts")
    open(path, "w", encoding="utf-8", newline="\n").write(ts)
    counts = {k: sum(1 for b in bs if b["kind"] == k)
              for bs in tabs.values() for k in {b["kind"] for b in bs}}
    total = sum(len(b) for b in tabs.values())
    print(f"  {mid}: {total} blocks, {len(quiz)} quiz  ->  src/content/{mid}.ts")
    return path


if __name__ == "__main__":
    args = sys.argv[1:]
    ids = [f"m{i:02d}" for i in range(2, 21)] if args == ["--all"] else args
    if not ids:
        raise SystemExit(__doc__)
    for mid in ids:
        migrate(mid)
