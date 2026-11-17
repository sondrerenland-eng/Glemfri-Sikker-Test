#!/usr/bin/env python3
"""Bygg øve-appen.

Bruk: python3 build.py <prosjekt> <mal.html> <utmappe> [--bias] [--inline]

Skriver <utmappe>/index.html (malen med riktig tittel) og <utmappe>/deck.js
(alle spørsmål som window.DECK). Med --inline havner dataene i index.html,
så appen blir én fil uten deck.js.
"""
import hashlib, html as HTML, json, pathlib, re, statistics, sys, unicodedata
from datetime import date

LINE = re.compile(r"^([A-Z]): ?(.*)$")

def items(path):
    """Gir (tema, header, {prefiks: [tekst]}, linjenr) per ##-blokk i en @topic-fil."""
    topic, cur = None, None
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        s = line.strip()
        if not s: continue
        if s.startswith("@topic"):
            if cur: yield cur
            cur, topic = None, s.split(None, 1)[1]; continue
        if s.startswith("##"):
            if cur: yield cur
            cur = (topic, s[2:].strip(), {}, n); continue
        m = LINE.match(s)
        if not m or not cur: raise SystemExit(f"{path.name}:{n}: uventet linje: {s[:60]}")
        cur[2].setdefault(m[1], []).append(m[2].strip())
    if cur: yield cur

def case_blocks(path):
    """caser.txt: @case <id> | <tema> | <kilder>, så T:/I:, så ##-trinn med S/Q/A/D/E/H."""
    out, cur, step = [], None, None
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        s = line.strip()
        if not s: continue
        if s.startswith("@case"):
            p = [x.strip() for x in s[5:].split("|")] + ["-", "-"]
            cur = {"id": p[0], "t": p[1], "src": p[2], "L": {}, "steps": [], "n": n}; out.append(cur); step = None; continue
        if s.startswith("##"):
            if not cur: raise SystemExit(f"{path.name}:{n}: ## før @case")
            step = {"L": {}, "n": n}; cur["steps"].append(step); continue
        m = LINE.match(s)
        if not m or not cur: raise SystemExit(f"{path.name}:{n}: uventet linje: {s[:60]}")
        (step or cur)["L"].setdefault(m[1], []).append(m[2].strip())
    return out

def odd(t):
    return [c for c in t if unicodedata.category(c) in ("Cf", "Co") or (unicodedata.category(c) == "Cc" and c not in "\n\t")
            or (c.isalpha() and not any(k in unicodedata.name(c, "") for k in ("LATIN", "GREEK")))]

def one(L, k, need=True):
    v = L.get(k, [])
    return (len(v) == 1) if need else (len(v) <= 1)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    proj, tpl, outdir = map(pathlib.Path, args)
    cfg = json.loads((proj / "config.json").read_text(encoding="utf-8"))
    topics = {t["id"] for t in cfg["topics"]}
    exams = [e["code"] for e in cfg["exams"]]
    study = {e["code"] for e in cfg.get("studySources", [])}
    if study & set(exams): raise SystemExit(f"Samme kode brukt for eksamen og studiekilde: {study & set(exams)}")
    themes = cfg.get("themes", {})
    err, warn, seen, mc, ex, cs = [], [], {}, [], [], []

    def sources(raw, where):
        s, sp = [], []
        for part in [x.strip() for x in raw.split(";") if x.strip() not in ("", "-")]:
            code, _, d = part.partition(" ")
            if code in exams: s.append({"c": code, "d": d})
            elif code in study: sp.append({"c": code, "d": d})
            else: err.append(f"{where}: ukjent kildekode '{code}'")
        return s, sp

    def head(h, where):
        p = [x.strip() for x in h.split("|")] + ["-"] * 3
        keys = [k.strip() for k in re.split(r"[;,]", p[0]) if k.strip() not in ("", "-")]
        for k in [k for k in keys if k not in themes]: warn.append(f"{where}: ukjent tema-nøkkel '{k}' (fjernet)")
        s, sp = sources(p[1], where)
        return [k for k in keys if k in themes], s, sp, ("" if p[2] in ("", "-") else p[2])

    def check_text(where, texts):
        for txt in texts:
            if odd(txt): err.append(f"{where}: rare tegn {[hex(ord(c)) for c in odd(txt)]}")

    for f in sorted((proj / "mc").glob("*.txt")):
        for t, h, L, n in items(f):
            w = f"{f.name}:{n}"
            if t not in topics: err.append(f"{w}: ukjent tema '{t}'"); continue
            k, s, sp, r = head(h, w)
            Q, A, D, E, Hh, M = (L.get(x, []) for x in "QADEHM")
            if not (one(L, "Q") and one(L, "A") and one(L, "E") and one(L, "H", False) and one(L, "M", False)) or not 2 <= len(D) <= 4:
                err.append(f"{w}: trenger 1 Q, 1 A, 2–4 D, 1 E og høyst 1 H og 1 M"); continue
            if len({o.casefold() for o in A + D}) != len(A + D): err.append(f"{w}: like alternativer")
            norm = re.sub(r"\W+", " ", Q[0].casefold()).strip()
            if norm in seen: err.append(f"{w}: duplikat av {seen[norm]}")
            seen[norm] = w
            check_text(w, Q + A + D + E + Hh + M)
            it = {"id": f"{t}-{hashlib.sha1(Q[0].encode()).hexdigest()[:7]}", "t": t, "q": Q[0], "a": A[0], "d": D, "e": E[0]}
            for key, val in (("h", Hh[0] if Hh else ""), ("m", M[0] if M else ""), ("k", k), ("s", s), ("sp", sp), ("r", r)):
                if val: it[key] = val
            mc.append(it)

    exf = proj / "eksamen.txt"
    for t, h, L, n in (items(exf) if exf.exists() else []):
        w = f"eksamen.txt:{n}"
        k, s, sp, _ = head(h, w)
        if t not in topics or len(L.get("X", [])) != 1 or not L.get("P"): err.append(f"{w}: trenger gyldig tema, 1 X og P-linjer"); continue
        check_text(w, L["X"] + L["P"])
        it = {"id": f"x-{t}-{hashlib.sha1(L['X'][0].encode()).hexdigest()[:7]}", "t": t, "q": L["X"][0], "p": L["P"]}
        for key, val in (("k", k), ("s", s), ("sp", sp)):
            if val: it[key] = val
        ex.append(it)

    cf = proj / "caser.txt"
    for c in (case_blocks(cf) if cf.exists() else []):
        w = f"caser.txt:{c['n']}"
        if c["t"] not in topics: err.append(f"{w}: ukjent tema '{c['t']}'"); continue
        if not one(c["L"], "T") or not c["L"].get("I") or len(c["steps"]) < 2:
            err.append(f"{w}: casen trenger T, minst én I og minst to ##-trinn"); continue
        s, sp = sources(c["src"], w)
        steps = []
        for st in c["steps"]:
            L, sw = st["L"], f"caser.txt:{st['n']}"
            D = L.get("D", [])
            if not (one(L, "Q") and one(L, "A") and one(L, "E") and one(L, "S", False) and one(L, "H", False)) or not 2 <= len(D) <= 4:
                err.append(f"{sw}: trinnet trenger 1 Q, 1 A, 2–4 D, 1 E og høyst 1 S og 1 H"); continue
            if len({o.casefold() for o in L["A"] + D}) != len(L["A"] + D): err.append(f"{sw}: like alternativer")
            check_text(sw, sum((L.get(x, []) for x in "SQADEH"), []))
            step = {"q": L["Q"][0], "a": L["A"][0], "d": D, "e": L["E"][0]}
            if L.get("S"): step["s"] = L["S"][0]
            if L.get("H"): step["h"] = L["H"][0]
            steps.append(step)
        check_text(w, c["L"]["T"] + c["L"]["I"])
        it = {"id": f"c-{c['id']}", "t": c["t"], "title": c["L"]["T"][0], "intro": "\n".join(c["L"]["I"]), "steps": steps}
        if s: it["s"] = s
        if sp: it["sp"] = sp
        cs.append(it)
    if len({i["id"] for i in mc + ex + cs}) != len(mc + ex + cs): err.append("id-kollisjon")

    th = []
    for key, label in themes.items():
        tagged = [i for i in mc + ex if key in i.get("k", [])]
        codes = {s["c"] for i in tagged for s in i.get("s", [])}
        th.append({"id": key, "label": label, "exams": [c for c in exams if c in codes],
                   "nMc": sum(1 for i in mc if key in i.get("k", [])), "nEx": sum(1 for i in ex if key in i.get("k", []))})

    print(f"Flervalg {len(mc)} (fra eksamen {sum(1 for q in mc if q.get('s'))}, studiekilder {sum(1 for q in mc if q.get('sp') and not q.get('s'))}) · kort {len(ex)} · caser {len(cs)} ({sum(len(c['steps']) for c in cs)} trinn)")
    for t in cfg["topics"]:
        print(f"  {t['id']:<12}{sum(q['t'] == t['id'] for q in mc):>4} flervalg {sum(c['t'] == t['id'] for c in ex):>3} kort")
    ew = [len(q["e"].split()) for q in mc]
    print(f"Forklaring: snitt {statistics.mean(ew):.0f} ord · med huskeregel {sum(1 for q in mc if q.get('h'))}/{len(mc)} · med «Vis mer» {sum(1 for q in mc if q.get('m'))}")
    for q in mc:
        if len(q["e"].split()) > 55: warn.append(f"lang forklaring ({len(q['e'].split())} ord): {q['q'][:60]}")
        if q.get("h") and len(q["h"].split()) > 16: warn.append(f"lang huskeregel: {q['h'][:60]}")
    longest = [q for q in mc if len(q["a"]) > max(map(len, q["d"]))]
    print(f"Riktig svar lengst: {len(longest)}/{len(mc)} ({100 * len(longest) // max(1, len(mc))} %, mål ≤ 40 %)")
    for q in mc:
        if len(q["a"]) > 1.6 * max(map(len, q["d"])): print(f"  > 1,6×: {q['q'][:70]}")
    absw = re.compile(r"\b(alltid|aldri|bare|kun|uansett|ingen|always|never|only)\b", re.I)
    cue = [q for q in mc if sum(bool(absw.search(d)) for d in q["d"]) >= 2]
    print(f"Spørsmål med ≥ 2 distraktorer med absolutte ord: {len(cue)} (mål: få)")
    for x in sorted(th, key=lambda x: -len(x["exams"])):
        print(f"  {len(x['exams'])} eks. · {x['label']} ({x['nMc']} flervalg, {x['nEx']} kort)")
    if "--bias" in sys.argv:
        for q in longest: print(f"\n## {q['q'][:60]}\n  A: {q['a']}\n" + "\n".join(f"  D{i}: {d}" for i, d in enumerate(q["d"], 1)))
    for x in warn: print("ADVARSEL:", x)
    for x in err: print("FEIL:", x)
    if err: sys.exit(1)

    data = {k: cfg.get(k, d) for k, d in (("title", ""), ("appName", cfg["title"]), ("subtitle", ""), ("storageKey", "eksamen"),
                                          ("groups", []), ("topics", []), ("exams", []), ("studySources", []))}
    data.update(themes=th, mc=mc, ex=ex, cases=cs, built=date.today().isoformat())
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    page = tpl.read_text(encoding="utf-8")
    page = re.sub(r"<title>.*?</title>", lambda m: "<title>" + HTML.escape(cfg["title"]) + "</title>", page, count=1, flags=re.S)
    m = re.search(r'<script id="deck-data" type="application/json">(.*?)</script>', page, re.S)
    if not m: raise SystemExit('Malen mangler <script id="deck-data" type="application/json">')
    outdir.mkdir(parents=True, exist_ok=True)
    if "--inline" in sys.argv:
        page = page[:m.start(1)] + js.replace("</", "<\\/") + page[m.end(1):]
        page = re.sub(r'[ \t]*<script src="deck\.js"></script>\n?', "", page)
        (outdir / "deck.js").unlink(missing_ok=True)
    else:
        page = page[:m.start(1)] + page[m.end(1):]
        if 'src="deck.js"' not in page: raise SystemExit('Malen laster ikke deck.js (<script src="deck.js">)')
        (outdir / "deck.js").write_text("window.DECK=" + js + ";\n", encoding="utf-8")
    (outdir / "index.html").write_text(page, encoding="utf-8")
    sizes = " + ".join(f"{p.name} {p.stat().st_size // 1024} KB" for p in (outdir / "index.html", outdir / "deck.js") if p.exists())
    print(f"Skrev {outdir}: {sizes}")

main()
