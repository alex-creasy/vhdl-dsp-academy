#!/usr/bin/env python3
"""Put quiz options in a canonical, content-derived order.

    python tools/shuffle_quiz.py [--check] [src/content/m07.ts ...]

WHY
---
Length was the first tell: the right answer was the visibly longest
option in 199 of 241 questions, so "pick the longest" scored 83%
without reading anything. Fixing that by hand turned up a second,
completely independent one: the right answer was option B in 214 of
241. "Always pick B" scored 89%.

Both come from the same authoring habit rather than from carelessness.
You write the question, you write the true answer while it is still in
your head, and then you write the wrong ones -- so the true answer lands
in slot two and gets the full explanation, and the distractors land
after it and get a dismissal each.

The length tell has to be fixed by writing better distractors; there is
no script for that. The position tell is purely mechanical, so it gets
a script.

WHY NOT random.shuffle
----------------------
Because it is not reproducible and, worse, not idempotent: run it twice
and every question moves again, so the diff of a one-line content edit
is the entire quiz. The order here is a pure function of the text --
options are sorted by the SHA-1 of the question plus the option -- so
running it on an unchanged file changes nothing, and the position of an
answer cannot be predicted without already knowing which one it is.
"""
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

STR = re.compile(r'"((?:[^"\\]|\\.)*)"|\'((?:[^\'\\]|\\.)*)\'|`((?:[^`\\]|\\.)*)`', re.S)


def _skip(text, i):
    """Advance past a string literal or a // comment starting at i."""
    if text[i] in "\"'`":
        m = STR.match(text, i)
        return m.end() if m else i + 1
    if text.startswith("//", i):
        j = text.find("\n", i)
        return len(text) if j < 0 else j
    return i + 1


def balanced(text, start, open_ch, close_ch):
    """Index just past the closer matching the opener at `start`."""
    depth = 0
    i = start
    while i < len(text):
        c = text[i]
        if c in "\"'`" or text.startswith("//", i):
            i = _skip(text, i)
            continue
        if c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return len(text)


def split_items(body):
    """Split an array body on top-level commas, keeping each item verbatim."""
    items, depth, start = [], 0, 0
    i = 0
    while i < len(body):
        c = body[i]
        if c in "\"'`" or body.startswith("//", i):
            i = _skip(body, i)
            continue
        if c in "([{":
            depth += 1
        elif c in ")]}":
            depth -= 1
        elif c == "," and depth == 0:
            items.append(body[start:i])
            start = i + 1
        i += 1
    tail = body[start:]
    if tail.strip():
        items.append(tail)
    return items


def literal_text(item):
    """The concatenated value of an item made of string literals."""
    out, i = [], 0
    while i < len(item):
        if item[i] in "\"'`":
            m = STR.match(item, i)
            if m:
                s = next(g for g in m.groups() if g is not None)
                out.append(re.sub(r"\\(.)", r"\1", s))
                i = m.end()
                continue
        i = _skip(item, i) if (item.startswith("//", i)) else i + 1
    return "".join(out)


def reorder(path, check_only=False):
    """Rewrite one content file. Returns the number of questions moved."""
    src = open(path, encoding="utf-8").read()
    qm = re.search(r"\bquiz\s*:\s*\[", src)
    if not qm:
        return 0

    quiz_end = balanced(src, qm.end() - 1, "[", "]")
    out = src[:qm.end()]
    body = src[qm.end():quiz_end - 1]
    moved = 0

    pos = 0
    rebuilt = []
    while True:
        j = body.find("{", pos)
        if j < 0:
            break
        k = balanced(body, j, "{", "}")
        obj = body[j:k]
        rebuilt.append(body[pos:j])
        pos = k

        om = re.search(r"\boptions\s*:\s*\[", obj)
        cm = re.search(r"\bcorrect\s*:\s*(\d+)", obj)
        qtm = re.search(r"\bq\s*:\s*", obj)
        if not (om and cm and qtm):
            rebuilt.append(obj)
            continue

        oend = balanced(obj, om.end() - 1, "[", "]")
        items = [it for it in split_items(obj[om.end():oend - 1]) if it.strip()]
        question = literal_text(obj[qtm.end():om.start()])
        correct = int(cm.group(1))
        if correct >= len(items):
            rebuilt.append(obj)
            continue

        answer = items[correct]
        # Sorting by a hash of question+option gives an order that is
        # stable, unpredictable, and independent of the order it is in
        # now -- which is what makes a second run a no-op.
        def rank(it):
            return hashlib.sha1(
                (question + "\x00" + literal_text(it)).encode("utf-8")).hexdigest()

        ordered = sorted(items, key=rank)
        if ordered == items:
            rebuilt.append(obj)
            continue
        moved += 1

        indent = re.match(r"\s*", items[0]).group(0)
        # The closing bracket lines up with `options:`, not with the
        # options themselves.
        line_start = obj.rfind("\n", 0, om.start()) + 1
        closing = re.match(r"[^\S\n]*", obj[line_start:]).group(0)
        new_body = "".join(indent + it.strip() + "," for it in ordered)
        new_obj = obj[:om.end()] + new_body + "\n" + closing + "]" + obj[oend:]
        # Update `correct` in the rewritten object, not the old offsets.
        new_obj = re.sub(r"\bcorrect\s*:\s*\d+",
                         "correct: %d" % ordered.index(answer), new_obj, count=1)
        rebuilt.append(new_obj)

    rebuilt.append(body[pos:])
    out += "".join(rebuilt) + src[quiz_end - 1:]

    if moved and not check_only:
        open(path, "w", encoding="utf-8", newline="\n").write(out)
    return moved


def main(argv):
    check_only = "--check" in argv
    paths = [a for a in argv if a.endswith(".ts")]
    if not paths:
        d = os.path.join(ROOT, "src", "content")
        paths = [os.path.join(d, f) for f in sorted(os.listdir(d))
                 if re.fullmatch(r"m\d\d\.ts", f)]

    total = 0
    for p in paths:
        n = reorder(p, check_only)
        total += n
        if n:
            print("%-12s %d question(s) reordered" % (os.path.basename(p), n))
    if check_only:
        print("%d question(s) not in canonical order." % total)
        return 1 if total else 0
    print("%d question(s) reordered." % total)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
