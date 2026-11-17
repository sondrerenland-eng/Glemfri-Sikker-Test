#!/usr/bin/env python3
"""Rett flervalg i mc/*.txt. Bruk: patch.py <prosjekt>/mc <patch.txt>

    ## <starten av spørsmålsteksten, unik>
    A: nytt riktig svar
    D2: ny distraktor nr. 2 (1-basert)
    E: ny enkel forklaring (den gamle flyttes til M hvis den sier noe mer)
    H: ny huskeregel
    M: ny utdyping til «Vis mer»
"""
import pathlib, re, sys

def stems(t): return {w[:5] for w in re.findall(r"[a-zæøå0-9]{4,}", t.casefold())}

mc, patch = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]).read_text(encoding="utf-8")
files = {f: f.read_text(encoding="utf-8") for f in sorted(mc.glob("*.txt"))}
ok = bad = 0
for chunk in re.split(r"^## ", patch, flags=re.M)[1:]:
    lines = [l.strip() for l in chunk.splitlines() if l.strip()]
    hits = [(f, m) for f, t in files.items() for m in re.finditer(r"^Q: " + re.escape(lines[0]), t, re.M)]
    if len(hits) != 1: print(f"Ikke unik ({len(hits)}): {lines[0]}"); bad += 1; continue
    f, m = hits[0]; t = files[f]
    a = t.rfind("\n##", 0, m.start()) + 1
    b = min([x for x in (t.find("\n##", m.end()), t.find("\n@topic", m.end())) if x >= 0] or [len(t)])
    block = t[a:b]; core = block.rstrip("\n"); tail = block[len(core):]
    bl = core.split("\n"); new = {}
    for e in lines[1:]:
        k, _, v = e.partition(": ")
        if k == "A": bl = ["A: " + v if l.startswith("A: ") else l for l in bl]
        elif re.fullmatch(r"D[1-4]", k):
            dpos = [i for i, l in enumerate(bl) if l.startswith("D: ")]
            if int(k[1]) <= len(dpos): bl[dpos[int(k[1]) - 1]] = "D: " + v
            else: print("Finnes ikke:", k, lines[0][:40])
        elif k in ("E", "H", "M"): new[k] = v
        else: print("Ugyldig linje:", e)
    if new:
        get = lambda k: next((l[3:] for l in bl if l.startswith(k + ": ")), "")
        oe, oh, om = get("E"), get("H"), get("M")
        if "E" in new and "M" not in new and not om and oe and oe != new["E"]:
            st = stems(oe); nov = st - stems(new["E"] + " " + new.get("H", oh))
            if len(nov) >= 3 and len(nov) >= 0.35 * len(st): new["M"] = oe
        e2, h2, m2 = new.get("E", oe), new.get("H", oh), new.get("M", om)
        bl = [l for l in bl if not re.match(r"^[EHM]: ", l)] + ["E: " + e2] + (["H: " + h2] if h2 else []) + (["M: " + m2] if m2 else [])
    files[f] = t[:a] + "\n".join(bl) + tail + t[b:]; ok += 1
for f, t in files.items(): f.write_text(t, encoding="utf-8")
print(f"Endret {ok}, ikke funnet {bad}")
