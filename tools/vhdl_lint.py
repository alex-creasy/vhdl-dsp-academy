#!/usr/bin/env python3
"""Structural checks that say WHERE the mistake is, not where the parser gave up.

WHY THIS EXISTS
---------------
Twice in one afternoon a learner lost time to the same shape of error:

    ERROR: [VRFC 10-4982] syntax error near 'process' [...:65]

...where line 65 was `end process` and the actual mistake was a missing
`end case;` fifteen lines earlier. A parser reports where it could no
longer continue, which is downstream of where you went wrong -- always,
and by an amount that grows with how much correct code follows the
mistake.

That is not a defect in Vivado. A parser cannot know which of the four
open blocks you meant to close. But a checker that knows the file is
VHDL, and that VHDL blocks nest, can say: "the `case` you opened on line
62 is never closed", which is the sentence the learner needed.

Deliberately structural only. It does not type-check, does not resolve
names, and will never tell you an expression is wrong. It answers one
question -- do the blocks balance -- because that is the question whose
error message is worst.
"""
import re
import sys

# Openers, and what closes them. Order matters: the more specific
# patterns must be tried first ("end if" must not look like an "if").
OPENERS = [
    ("entity",       re.compile(r"^\s*entity\s+(\w+)\s+is\b", re.I)),
    ("architecture", re.compile(r"^\s*architecture\s+(\w+)\s+of\b", re.I)),
    ("component",    re.compile(r"^\s*component\s+(\w+)", re.I)),
    ("package body", re.compile(r"^\s*package\s+body\s+(\w+)\s+is\b", re.I)),
    ("package",      re.compile(r"^\s*package\s+(?!body)(\w+)\s+is\b", re.I)),
    ("record",       re.compile(r"\bis\s+record\b", re.I)),
    ("block",        re.compile(r"^\s*(\w+)\s*:\s*block\b", re.I)),
    ("process",      re.compile(r"(^|\W)(?:(\w+)\s*:\s*)?process\b", re.I)),
    ("generate",     re.compile(r"\bgenerate\s*$", re.I)),
    ("case",         re.compile(r"(^|\W)case\b(?!.*\bend\s+case\b)", re.I)),
    ("loop",         re.compile(r"(^|\W)loop\s*$", re.I)),
    ("if",           re.compile(r"(^|\W)if\b", re.I)),
]

CLOSER_FOR = {
    "entity": "end entity / end", "architecture": "end architecture / end",
    "component": "end component", "package": "end package",
    "package body": "end package body", "record": "end record",
    "block": "end block", "process": "end process", "generate": "end generate",
    "case": "end case", "loop": "end loop", "if": "end if",
    "procedure": "end procedure", "function": "end function",
}

# A closer names its kind, or it does not.
#
# The first version matched `end <anything>;` for entity and
# architecture, which happily consumed `end component;` and reported
# both as unclosed. Decide by KEYWORD first, and only fall back to the
# bare `end;` / `end <name>;` form -- which is legal for entity,
# architecture, process and a few others -- by asking what is actually
# open.
CLOSER_KEYWORDS = {
    "entity", "architecture", "component", "package",
    "process", "generate", "case", "loop", "if",
    "procedure", "function", "record", "block",
}
END_RE = re.compile(r"^\s*end\b\s*(\w+)?", re.I)
END_PKG_BODY = re.compile(r"^\s*end\s+package\s+body\b", re.I)
BARE_END_OK = {"entity", "architecture", "process", "package", "package body",
               "loop", "generate", "procedure", "function", "block"}

# `if ... generate` is a generate, not an if; `for ... loop` is a loop.
GENERATE_LINE = re.compile(r"\bgenerate\b", re.I)

# What makes an `if` a BLOCK is the `then`, not the position of the
# `then`. Requiring it at end-of-line was wrong twice over: it missed
#
#     if    d_val(3) = '1' then return "111";        -- then, mid-line
#     elsif d_val(2) = '1' then return "100";
#
# which is an ordinary style, and it missed a condition wrapped across
# lines, where the `then` is simply on a later one. Both then produced
# the same nonsense -- "`end if` closes nothing" -- against code that is
# entirely correct. A one-line `if ... then ...; end if;` is excluded by
# the opener pattern itself, so a stray `then` cannot open a block that
# the same line already closed.
THEN_RE = re.compile(r"\bthen\b", re.I)
MAX_CONDITION_LINES = 10

# The complete one-liner is the commonest `if` in this repo:
#
#     if (idx mod 2) = 1 then a <= '1'; else a <= '0'; end if;
#
# It opens and closes on one line and must leave the stack untouched.
# Trying to express that as a negative lookahead on the opener pattern
# fails in a way worth recording: the regex simply slides along and
# matches the `if` in the trailing `end if` instead, where the lookahead
# is satisfied because nothing follows it. Count both keywords on the
# line and use the difference -- there is no lookaround that means
# "later in this line" without also meaning "at a later position".
IF_KEYWORD = re.compile(r"(?:^|\W)if\b", re.I)
END_IF_KEYWORD = re.compile(r"\bend\s+if\b", re.I)


def _net_ifs(line):
    """How many `if` blocks this line leaves open (negative: closes)."""
    without_closers = END_IF_KEYWORD.sub(" ", line)
    return len(IF_KEYWORD.findall(without_closers)) - len(END_IF_KEYWORD.findall(line))

# A subprogram is the one construct whose header routinely spans lines,
# and whose two forms are told apart only at the very end of it:
#
#     procedure check(a : std_logic; msg : string);        -- declaration
#     procedure check(a : std_logic; msg : string) is      -- body, opens
#
# Getting this wrong is not a near miss. A body's `end procedure;` then
# closes the enclosing PROCESS, whose own `end process;` closes the
# ARCHITECTURE, and the file is reported as broken three times over at
# lines that are all perfectly correct. That is exactly the flavour of
# wrongness this whole module exists to remove, so the header is read to
# its end -- across as many lines as it takes -- before deciding.
SUBPROG_RE = re.compile(
    r"^\s*(?:(?:impure|pure)\s+)?(procedure|function)\s+(\w+|\"[^\"]+\")", re.I)
MAX_HEADER_LINES = 20


def _strip(line):
    """Remove comments and string/character literals, which may contain keywords."""
    line = re.sub(r'"[^"]*"', '""', line)
    line = re.sub(r"'.'", "'x'", line)
    return line.split("--")[0]


def _subprogram_header(lines, i):
    """Read a subprogram header from line index `i`.

    Returns (is_body, last_index). Parentheses are counted so that a `;`
    separating two parameters is not mistaken for the end of the header.
    """
    depth = 0
    for j in range(i, min(i + MAX_HEADER_LINES, len(lines))):
        text = _strip(lines[j])
        for ch in text:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
        if depth > 0:
            continue
        stripped = text.strip()
        if re.search(r"\bis\s*$", stripped, re.I):
            return True, j
        if ";" in text:
            return False, j
    return False, i


def _condition_continues(lines, i):
    """Does the `if` starting at line index `i` reach a `then` below it?

    A wrapped condition puts the `then` on a later line, so the opener
    is invisible to a line-at-a-time scan. Stop at the first `;` at
    paren depth zero: past that the statement is over, and any `then`
    found later belongs to a different one.
    """
    depth = 0
    for j in range(i, min(i + MAX_CONDITION_LINES, len(lines))):
        text = _strip(lines[j])
        if j > i and THEN_RE.search(text):
            return True
        for ch in text:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
        if depth <= 0 and ";" in (text if j > i else text.split("if", 1)[-1]):
            return False
    return False


def structural_problems(path=None, text=None):
    """Return a list of (line, message). Empty means the blocks balance."""
    if text is None:
        text = open(path, encoding="utf-8", errors="replace").read()
    lines = text.split("\n")
    stack = []          # (kind, line_no, name)
    problems = []

    i = 0
    while i < len(lines):
        n = i + 1
        line = _strip(lines[i])
        i += 1
        if not line.strip():
            continue

        # Closers first, so `end if` is never mistaken for an `if`.
        m_end = END_RE.match(line)
        if m_end:
            word = (m_end.group(1) or "").lower()
            if END_PKG_BODY.match(line):
                kind = "package body"
            elif word in CLOSER_KEYWORDS:
                kind = word
            elif stack and stack[-1][0] in BARE_END_OK:
                # `end;` or `end my_arch;` closes whatever is open.
                kind = stack[-1][0]
            else:
                kind = None

            if kind:
                for k in range(len(stack) - 1, -1, -1):
                    if stack[k][0] == kind:
                        for skipped in stack[k + 1:]:
                            problems.append((
                                skipped[1],
                                "`%s`%s opened here is never closed — expected `%s` "
                                "before the `end %s` on line %d"
                                % (skipped[0],
                                   " (%s)" % skipped[2] if skipped[2] else "",
                                   CLOSER_FOR[skipped[0]], kind, n)))
                        del stack[k:]
                        break
                else:
                    problems.append((n, "`end %s` here closes nothing — there is "
                                        "no open `%s` above it" % (kind, kind)))
                if not line.rstrip().endswith(";"):
                    problems.append((n, "`%s` needs a semicolon at the end"
                                        % line.strip()[:44]))
                continue

        m_sub = SUBPROG_RE.match(line)
        if m_sub:
            is_body, last = _subprogram_header(lines, n - 1)
            i = last + 1
            if is_body:
                name = m_sub.group(2)
                stack.append((m_sub.group(1).lower(), n,
                              name if name.isidentifier() else ""))
            continue

        for kind, rx in OPENERS:
            m = rx.search(line)
            if not m:
                continue
            if kind == "if" and GENERATE_LINE.search(line):
                kind = "generate"
            elif kind == "if":
                if _net_ifs(line) <= 0:
                    continue      # opened and closed on this line
                if not THEN_RE.search(line) and not _condition_continues(lines, n - 1):
                    continue      # `if` inside an expression, not a block
            if kind == "loop" and re.search(r"\bend\s+loop\b", line, re.I):
                continue
            name = ""
            for g in (m.groups() or ()):
                if isinstance(g, str) and g and g.isidentifier() and g.lower() != kind:
                    name = g
                    break
            stack.append((kind, n, name))
            break

    for kind, n, name in stack:
        problems.append((n, "`%s`%s opened here is never closed — the file ends "
                            "with it still open, so `%s` is missing"
                         % (kind, " (%s)" % name if name else "", CLOSER_FOR[kind])))
    return sorted(set(problems))


def explain(path=None, text=None):
    """One human-readable block, or '' when nothing structural is wrong."""
    probs = structural_problems(path, text)
    if not probs:
        return ""
    out = ["Structural check — a parser reports where it gave up, which is",
           "usually below where the mistake is. Counting the blocks instead:"]
    for line, msg in probs:
        out.append("  line %d: %s" % (line, msg))
    return "\n".join(out)


if __name__ == "__main__":
    for p in sys.argv[1:]:
        e = explain(p)
        print("%s: %s" % (p, e if e else "blocks balance"))
