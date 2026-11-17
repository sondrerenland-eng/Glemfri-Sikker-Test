#!/usr/bin/env python3
"""Bytt svaralternativer i spørsmålsfilene uten å røre spørsmål og forklaring.

Bruk: python3 apply_patch.py <mc-mappe> <patchfil>
Patchformat:
    ## <starten av spørsmålsteksten, unik>
    A: nytt riktig svar        (valgfri)
    D: ny distraktor           (erstatter alle distraktorer hvis oppgitt)
"""
import pathlib, re, sys
mcdir, patchfile = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
patches, cur = [], None
for line in patchfile.read_text(encoding="utf-8").splitlines():
    s = line.strip()
    if not s:
        continue
    if s.startswith("## "):
        cur = {"pre": s[3:].strip(), "A": None, "D": []}
        patches.append(cur)
    else:
        k, _, v = s.partition(":")
        (cur.__setitem__("A", v.strip()) if k == "A" else cur["D"].append(v.strip()))
files = {f: f.read_text(encoding="utf-8").split("\n") for f in sorted(mcdir.glob("*.txt"))}
ok = 0
for p in patches:
    hits = [(f, i) for f, lines in files.items() for i, l in enumerate(lines)
            if l.startswith("Q: ") and l[3:].startswith(p["pre"])]
    if len(hits) != 1:
        print(f"Treff={len(hits)}: {p['pre']}")
        continue
    f, i = hits[0]
    lines = files[f]
    j = i + 1
    block = []
    while j < len(lines) and re.match(r"^[ADE]: ", lines[j]):
        block.append(lines[j]); j += 1
    a = [l for l in block if l.startswith("A: ")]
    e = [l for l in block if l.startswith("E: ")]
    d = [l for l in block if l.startswith("D: ")]
    if p["A"]:
        a = ["A: " + p["A"]]
    if p["D"]:
        d = ["D: " + x for x in p["D"]]
    lines[i + 1:j] = a + d + e
    ok += 1
for f, lines in files.items():
    f.write_text("\n".join(lines), encoding="utf-8")
print(f"Brukte {ok} av {len(patches)} endringer")
