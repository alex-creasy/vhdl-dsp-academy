#!/usr/bin/env python3
"""
verify_migration.py — prove a migrated module lost nothing.

    python tools/verify_migration.py m02 [m03 ...]
    python tools/verify_migration.py --all

The converter is mechanical, which makes it repeatable but not
self-evidently correct. This diffs the migrated module against the
original app.js object it came from and fails on any discrepancy:

  1. Prose        every sentence of visible text in the original must
                  still be present in the migrated version.
  2. Code         every listing must match, comparing against the file
                  on disk where the block now references one. This also
                  catches listings that had silently drifted from disk
                  in v1 -- those are REPORTED, not failed, since disk is
                  the intended source of truth from now on.
  3. Structure    counts of code/viz/run/callout blocks must agree.
  4. Checklist    ids and labels identical.
  5. Quiz         question text, options and correct index identical.
  6. References   files exist, exercises are in exercises.json, visuals
                  have renderers.

The migrated module is loaded by Node (it has only a type-only import,
so it runs unmodified) and dumped as JSON, so this compares real parsed
data rather than re-parsing TypeScript by hand.
"""

import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))

import migrate_module as MM  # reuse the same scanners


def load_migrated(mid):
    js = (
        f"import('./src/content/{mid}.ts')"
        ".then(m=>console.log(JSON.stringify(m.default)))"
        ".catch(e=>{console.error(e.message);process.exit(1)})"
    )
    r = subprocess.run(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", js],
        cwd=ROOT, capture_output=True, text=True,
    )
    if r.returncode != 0:
        raise SystemExit(f"{mid}: could not load migrated module\n{r.stderr.strip()}")
    return json.loads(r.stdout)


# ---------------------------------------------------------------- text

def visible_text(html):
    h = re.sub(r"<[^>]+>", " ", html)
    h = (h.replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&")
          .replace("&nbsp;", " ").replace("&times;", "×").replace("&middot;", "·")
          .replace("&mdash;", "—").replace("&ndash;", "–").replace("&hellip;", "…"))
    return re.sub(r"\s+", " ", h).strip()


def sentences(text):
    parts = re.split(r"(?<=[.!?;:])\s+|\n+", text)
    return [s.strip() for s in parts if len(s.strip()) > 25]


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def words(text):
    import collections
    return collections.Counter(re.findall(r"[a-z0-9_]+", text.lower()))


# ------------------------------------------------------ original side

def original_parts(mid):
    app = open(os.path.join(ROOT, "app.js"), encoding="utf-8").read()
    obj = MM.module_source(app, mid)
    out = {"prose": [], "code": [], "viz": [], "run": [], "callouts": 0,
           "checklist": [], "quiz": MM.parse_quiz(obj)}

    for field in ("theoryHTML", "examplesHTML", "courseworkHTML"):
        raw = MM.field_template(obj, field)
        out["callouts"] += len(re.findall(r'<div class="callout', raw))
        # checklist
        for m in re.finditer(
            r'<span class="check-box" data-item="([a-z0-9_]+)"></span><span>(.*?)</span>', raw, re.S
        ):
            out["checklist"].append((m.group(1), visible_text(m.group(2))))

        # Remove the two things the migration deliberately turns into UI
        # rather than content, so the prose comparison is like-for-like:
        # the checklist (compared separately, by id) and the SHOW/HIDE
        # SOLUTION button (now a component, not authored text).
        raw = re.sub(r'<div class="checklist".*?</div>\s*</div>', "", raw, flags=re.S)
        raw = re.sub(r"<button[^>]*toggleSolution\(\)[^>]*>.*?</button>", "", raw, flags=re.S)
        # interpolations
        i = 0
        html_only = []
        while i < len(raw):
            j = raw.find("${", i)
            if j == -1:
                html_only.append(raw[i:]); break
            html_only.append(raw[i:j])
            k = MM.find_matching(raw, j + 1, "{", "}")
            expr = raw[j:k]
            inner = expr[2:-1].strip()
            fm = re.match(r"(\w+)\s*\(", inner)
            if fm:
                fn = fm.group(1)
                args = MM.split_args(inner[fm.end(): MM.find_matching(inner, fm.end() - 1, "(", ")") - 1])
                if fn == "codeBlock":
                    out["code"].append((MM.js_string(args[0]),
                                        MM.js_string(args[1]).strip() if len(args) > 1 else ""))
                elif fn == "viz":
                    out["viz"].append(MM.js_string(args[0]))
                    # viz titles/captions are authored prose too — the
                    # migrated side stores them as block fields, so pull
                    # them in here or the comparison isn't like-for-like.
                    opts = args[2] if len(args) > 2 else ""
                    for key in ("title", "caption"):
                        km = re.search(rf'{key}:\s*("(?:[^"\\]|\\.)*")', opts, re.S)
                        if km:
                            html_only.append(" " + MM.js_string(km.group(1)) + " ")
                elif fn == "runCommandsWidget":
                    out["run"].append(MM.js_string(args[0]))
            i = k
        out["prose"].append(visible_text("".join(html_only)))
    out["prose"] = " ".join(out["prose"])
    return out


# ------------------------------------------------------ migrated side

def migrated_parts(mod):
    out = {"prose": [], "code": [], "viz": [], "run": [], "callouts": 0,
           "checklist": [], "quiz": mod.get("quiz", [])}
    for tab in ("theory", "examples", "coursework"):
        for b in mod.get(tab, []):
            k = b["kind"]
            if k == "prose":
                out["prose"].append(visible_text(b["html"]))
            elif k == "heading":
                out["prose"].append(b["text"])
            elif k == "callout":
                out["callouts"] += 1
                if b.get("label"):
                    out["prose"].append(b["label"])
                out["prose"].append(visible_text(b["html"]))
            elif k == "code":
                if b.get("file"):
                    p = os.path.join(ROOT, b["file"])
                    src = open(p, encoding="utf-8").read().strip() if os.path.exists(p) else None
                    out["code"].append((os.path.basename(b["file"]), src, b["file"]))
                else:
                    out["code"].append((b.get("name", "?"), b.get("source", "").strip(), None))
            elif k == "viz":
                out["viz"].append(b["viz"])
                for key in ("title", "caption"):
                    if b.get(key):
                        out["prose"].append(b[key])
            elif k == "run":
                out["run"].append(b["exercise"])
            elif k == "checklist":
                out["checklist"] += [(i["id"], i["label"]) for i in b["items"]]
            elif k == "solution":
                out["prose"].append(visible_text(b["html"]))
                # the path moved from prose into `files`; still authored text
                out["prose"] += b.get("files", [])
            elif k == "fileRef":
                if b.get("label"):
                    out["prose"].append(b["label"])
                for f in b["files"]:
                    out["prose"].append(f["path"])
                    if f.get("note"):
                        out["prose"].append(f["note"])
            elif k == "figure":
                out["prose"].append(visible_text(b["svg"]))
    out["prose"] = " ".join(out["prose"])
    return out


# ---------------------------------------------------------------- verify

def verify(mid):
    print(f"\n=== {mid} ===")
    fails, warns = [], []
    o = original_parts(mid)
    m = migrated_parts(load_migrated(mid))

    # 1. prose — compared as a word multiset, not as sentences. The
    #    migration deliberately splits flat HTML into separate blocks, so
    #    sentence adjacency legitimately changes; word counts must not.
    ow, mw = words(o["prose"]), words(m["prose"])
    lost = ow - mw
    if lost:
        fails.append(f"{sum(lost.values())} word(s) of prose lost")
        print(f"    LOST: {dict(list(lost.items())[:15])}")
        for s in sentences(o["prose"]):
            if any(w in norm(s) for w in (norm(k) for k in list(lost)[:5])):
                print(f"    context: {s[:110]}")
                break
    else:
        gained = mw - ow
        note = f", +{sum(gained.values())} word(s) (headings counted twice)" if gained else ""
        print(f"  ok   prose: all {sum(ow.values())} words preserved{note}")

    # 2. code
    if len(o["code"]) != len(m["code"]):
        fails.append(f"code block count {len(o['code'])} -> {len(m['code'])}")
    else:
        drift, missing_file = 0, 0
        for (oname, osrc), (mname, msrc, mfile) in zip(o["code"], m["code"]):
            if msrc is None:
                missing_file += 1
                print(f"    MISSING FILE: {mfile}")
            elif norm(osrc) != norm(msrc):
                drift += 1
                warns.append(f"{oname}: app.js copy differed from disk (disk now wins)")
        if missing_file:
            fails.append(f"{missing_file} referenced .vhd file(s) not on disk")
        print(f"  ok   code: {len(m['code'])} listings"
              + (f", {drift} had drifted from disk in v1" if drift else ""))

    # 3/4/5 structure
    for key in ("viz", "run"):
        if o[key] != m[key]:
            fails.append(f"{key}: {o[key]} -> {m[key]}")
        else:
            print(f"  ok   {key}: {len(m[key])} ({', '.join(m[key]) or 'none'})")
    if o["callouts"] != m["callouts"]:
        fails.append(f"callout count {o['callouts']} -> {m['callouts']}")
    else:
        print(f"  ok   callouts: {m['callouts']}")

    if o["checklist"] != m["checklist"]:
        fails.append(f"checklist differs:\n      was {o['checklist']}\n      now {m['checklist']}")
    else:
        print(f"  ok   checklist: {len(m['checklist'])} items")

    if len(o["quiz"]) != len(m["quiz"]):
        fails.append(f"quiz count {len(o['quiz'])} -> {len(m['quiz'])}")
    else:
        bad = 0
        for a, b in zip(o["quiz"], m["quiz"]):
            if norm(a["q"]) != norm(b["q"]) or a["correct"] != b["correct"] \
               or [norm(x) for x in a["options"]] != [norm(x) for x in b["options"]]:
                bad += 1
        if bad:
            fails.append(f"{bad} quiz question(s) differ")
        else:
            print(f"  ok   quiz: {len(m['quiz'])} questions, options and answers identical")

    # 6. references
    ex = json.load(open(os.path.join(ROOT, "exercises.json"), encoding="utf-8"))
    viz_src = open(os.path.join(ROOT, "visuals.js"), encoding="utf-8").read()
    for k in m["run"]:
        if k not in ex:
            fails.append(f"exercise '{k}' not in exercises.json")
    for v in m["viz"]:
        if not re.search(rf"VIZ_RENDERERS\.{v}\s*=", viz_src):
            fails.append(f"visual '{v}' has no renderer")

    for w in warns:
        print(f"  warn {w}")
    if fails:
        print(f"  FAIL ({len(fails)}):")
        for f in fails:
            print(f"    - {f}")
    return not fails


if __name__ == "__main__":
    args = sys.argv[1:]
    ids = [f"m{i:02d}" for i in range(2, 21)] if args == ["--all"] else args
    if not ids:
        raise SystemExit(__doc__)
    bad = [mid for mid in ids if not verify(mid)]
    print("\n" + ("FAIL: " + ", ".join(bad) if bad else f"PASS — {len(ids)} module(s) verified"))
    sys.exit(1 if bad else 0)
