#!/usr/bin/env python3
"""Skriv ut spørsmålene i én mc-fil kompakt med nummer, til bruk med apply_epatch.py.
Bruk: dump_q.py <mc-fil> [--d]   (--d tar med distraktorene)"""
import pathlib, re, sys

f = pathlib.Path(sys.argv[1]); withd = "--d" in sys.argv
n, cur = 0, {}
def flush():
    if cur:
        out = f"{n}| {cur.get('Q', [''])[0]} => {cur.get('A', [''])[0]}"
        if withd: out += " | ikke: " + " / ".join(cur.get("D", []))
        out += f" || {cur.get('E', [''])[0]}"
        print(out)
for line in f.read_text(encoding="utf-8").splitlines():
    s = line.strip()
    if s.startswith("##"):
        flush(); n += 1; cur = {}; continue
    if s.startswith("@topic"):
        flush(); cur = {}; continue
    m = re.match(r"^([A-Z]): ?(.*)$", s)
    if m: cur.setdefault(m[1], []).append(m[2])
flush()
