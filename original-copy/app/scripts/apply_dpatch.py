#!/usr/bin/env python3
"""Bytt svaralternativer i mc/*.txt etter et patch-format:

    ## <starten av spørsmålsteksten (unik)>
    A: nytt riktig svar          (valgfri)
    D2: ny tekst for distraktor 2 (valgfri, 1-basert)

Bruk: apply_dpatch.py <mc-mappe> <patch.txt>
"""
import pathlib, re, sys

mcdir, patch = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
files = {f: f.read_text(encoding="utf-8") for f in sorted(mcdir.glob("*.txt"))}
items = re.split(r"^## ", patch.read_text(encoding="utf-8"), flags=re.M)[1:]
ok = miss = 0
for it in items:
    lines = [l for l in it.strip().splitlines() if l.strip()]
    prefix, edits = lines[0].strip(), lines[1:]
    hits = [(f, m) for f, txt in files.items() for m in re.finditer(r"^Q: " + re.escape(prefix), txt, re.M)]
    if len(hits) != 1:
        print(f"IKKE UNIK ({len(hits)}): {prefix}"); miss += 1; continue
    f, m = hits[0]
    txt = files[f]
    start = txt.rfind("\n## ", 0, m.start()) + 1
    end = txt.find("\n## ", m.end()); end = len(txt) if end < 0 else end
    nxt = txt.find("\n@topic", m.end())
    if 0 <= nxt < end: end = nxt
    block = txt[start:end]
    blines = block.split("\n")
    dpos = [i for i, l in enumerate(blines) if l.startswith("D: ")]
    for e in edits:
        k, _, val = e.partition(": ")
        if k == "A":
            blines = [("A: " + val) if l.startswith("A: ") else l for l in blines]
        elif re.fullmatch(r"D[1-4]", k):
            idx = int(k[1]) - 1
            blines[dpos[idx]] = "D: " + val
        else:
            print("ukjent linje:", e)
    files[f] = txt[:start] + "\n".join(blines) + txt[end:]
    ok += 1
for f, txt in files.items():
    f.write_text(txt, encoding="utf-8")
print(f"Endret {ok} spørsmål, {miss} ikke funnet")
