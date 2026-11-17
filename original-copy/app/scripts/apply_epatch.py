#!/usr/bin/env python3
"""Gi flervalgene i én fil nye, enkle forklaringer.

Bruk: apply_epatch.py <mc-fil> <patch.txt>

Patch-format (nummeret er spørsmålets plass i fila, 1 = første ##-blokk;
ordene etter nummeret må stemme med starten av spørsmålet, som kontroll):

    ## 3 Hva er
    E: ny, enkel og konkret forklaring
    H: kort huskeregel (valgfri)
    M: utdyping til «Vis mer» (valgfri)

Uten M flyttes den gamle forklaringen til M når den inneholder noe den nye
ikke sier. Finnes det allerede en M, beholdes den.
"""
import pathlib, re, sys

def stems(t):
    return {w[:5] for w in re.findall(r"[a-zæøåA-ZÆØÅ0-9]{4,}", t.casefold())}

def main():
    f, patch = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    lines = f.read_text(encoding="utf-8").split("\n")
    starts = [i for i, l in enumerate(lines) if l.strip().startswith("##")]
    bounds = []
    for k, s in enumerate(starts):
        e = starts[k + 1] if k + 1 < len(starts) else len(lines)
        for j in range(s + 1, e):
            if lines[j].strip().startswith("@topic"): e = j; break
        bounds.append((s, e))
    entries = re.split(r"^## ", patch.read_text(encoding="utf-8"), flags=re.M)[1:]
    edits, errors = {}, []
    for ent in entries:
        L = [l.strip() for l in ent.strip().split("\n") if l.strip()]
        m = re.match(r"^(\d+)\s*(.*)$", L[0])
        if not m: errors.append(f"mangler nummer: {L[0][:40]}"); continue
        nr, check = int(m[1]), m[2].strip()
        if not 1 <= nr <= len(bounds): errors.append(f"nr {nr} finnes ikke (fila har {len(bounds)})"); continue
        s, e = bounds[nr - 1]
        q = next((l.strip()[3:] for l in lines[s:e] if l.strip().startswith("Q: ")), "")
        norm = lambda x: re.sub(r"\W+", " ", x.casefold()).strip()
        if check and not norm(q).startswith(norm(check)):
            errors.append(f"nr {nr}: «{check}» stemmer ikke med «{q[:40]}»"); continue
        new = {}
        for l in L[1:]:
            k, _, v = l.partition(": ")
            if k not in ("E", "H", "M") or not v.strip(): errors.append(f"nr {nr}: ukjent linje «{l[:40]}»"); continue
            new[k] = v.strip()
        if "E" not in new: errors.append(f"nr {nr}: mangler E"); continue
        if nr in edits: errors.append(f"nr {nr}: står to ganger"); continue
        edits[nr] = new
    if errors:
        for x in errors: print("FEIL:", x)
        sys.exit(1)
    kept = 0
    for nr in sorted(edits, reverse=True):
        s, e = bounds[nr - 1]
        block = lines[s:e]
        old_e = next((l.strip()[3:] for l in block if l.strip().startswith("E: ")), "")
        old_m = next((l.strip()[3:] for l in block if l.strip().startswith("M: ")), "")
        old_h = next((l.strip()[3:] for l in block if l.strip().startswith("H: ")), "")
        new = edits[nr]
        nt = 0
        while nt < len(block) and not block[len(block) - 1 - nt].strip(): nt += 1
        core, tail = block[:len(block) - nt], block[len(block) - nt:]
        body = [l for l in core if not re.match(r"^\s*[EHM]: ", l)]
        mtxt = new.get("M") or old_m
        if not mtxt and old_e and old_e != new["E"]:
            st = stems(old_e); novel = st - stems(new["E"] + " " + new.get("H", ""))
            if len(novel) >= 3 and len(novel) >= 0.35 * max(1, len(st)): mtxt = old_e
        htxt = new.get("H") or old_h
        add = ["E: " + new["E"]] + (["H: " + htxt] if htxt else []) + (["M: " + mtxt] if mtxt else [])
        if mtxt: kept += 1
        lines[s:e] = body + add + tail
    f.write_text("\n".join(lines), encoding="utf-8")
    print(f"{f.name}: {len(edits)} av {len(bounds)} forklaringer byttet · {kept} med «Vis mer»"
          + ("" if len(edits) == len(bounds) else f" · MANGLER {sorted(set(range(1, len(bounds) + 1)) - set(edits))}"))

main()
