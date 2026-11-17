#!/usr/bin/env python3
"""Legg til ny ordlyd (V) og ekstra distraktorer (D+) i flervalgsfilene, etter spørsmåls-ID.

Bruk: python3 apply_vpatch.py <prosjekt> <patchfil> [<patchfil> ...]

Patchformat (én blokk per spørsmål, ID som i deck.js: <tema>-<sha1(Q)[:7]>):
    ## hjerte-576d0e7
    V: Annen ordlyd av samme spørsmål (samme riktige svar)
    D+: Ekstra feil alternativ som legges i distraktorpoolen

Kan kjøres flere ganger: linjer som allerede finnes, legges ikke inn på nytt.
"""
import hashlib, pathlib, re, sys

def parse(paths):
    out, cur = {}, None
    for p in paths:
        for n, line in enumerate(pathlib.Path(p).read_text(encoding="utf-8").splitlines(), 1):
            s = line.strip()
            if not s: continue
            if s.startswith("##"): cur = out.setdefault(s[2:].strip(), {"V": [], "D": []}); continue
            m = re.match(r"^(V|D\+):\s*(.+)$", s)
            if not m or cur is None: raise SystemExit(f"{p}:{n}: uventet linje: {s[:60]}")
            cur["V" if m[1] == "V" else "D"].append(m[2].strip())
    return out

def main():
    proj, files = pathlib.Path(sys.argv[1]), sys.argv[2:]
    patches, used, added = parse(files), set(), [0, 0]
    for f in sorted((proj / "mc").glob("*.txt")):
        lines, out, topic, i, changed = f.read_text(encoding="utf-8").splitlines(), [], None, 0, False
        while i < len(lines):
            s = lines[i].strip()
            if s.startswith("@topic"): topic = s.split(None, 1)[1]
            if not s.startswith("##"): out.append(lines[i]); i += 1; continue
            j = i + 1
            while j < len(lines) and not lines[j].strip().startswith(("##", "@topic")): j += 1
            block = lines[i:j]
            q = next((l.strip()[2:].strip() for l in block if l.strip().startswith("Q:")), None)
            pid = f"{topic}-{hashlib.sha1(q.encode()).hexdigest()[:7]}" if q else None
            if pid in patches:
                used.add(pid); p = patches[pid]
                have = {l.strip() for l in block}
                qi = max(k for k, l in enumerate(block) if l.strip().startswith(("Q:", "V:")))
                newv = [f"V: {v}" for v in p["V"] if f"V: {v}" not in have]
                block[qi + 1:qi + 1] = newv
                di = max(k for k, l in enumerate(block) if l.strip().startswith("D:"))
                newd = [f"D: {d}" for d in p["D"] if f"D: {d}" not in have]
                block[di + 1:di + 1] = newd
                added[0] += len(newv); added[1] += len(newd); changed = changed or bool(newv or newd)
            out.extend(block); i = j
        if changed: f.write_text("\n".join(out) + "\n", encoding="utf-8")
    miss = sorted(set(patches) - used)
    print(f"La inn {added[0]} V og {added[1]} D fra {len(used)} blokker." + (f" Fant ikke: {', '.join(miss)}" if miss else ""))
    if miss: sys.exit(1)

if __name__ == "__main__":
    main()
