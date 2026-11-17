#!/usr/bin/env python3
"""Bygg øve-appen.

Bruk: python3 build.py <prosjekt> <mal.html> <utmappe> [--bias] [--inline]

Skriver <utmappe>/index.html (malen med riktig tittel) og <utmappe>/deck.js
(alle spørsmål som window.DECK). Med --inline havner dataene i index.html,
så appen blir én fil uten deck.js.
"""
import hashlib, html as HTML, json, pathlib, re, statistics, sys, unicodedata
from datetime import date

LINE = re.compile(r"^([A-Z]{1,3}): ?(.*)$")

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
    """caser.txt: @case <id> | <tema> | <kilder>, så T/I/M/R og klinisk del (AMK/SC/K/TT/N), så ##-trinn med S/W/M/Q/A/D/E/F/H/Y/L/P."""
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

VITKEYS = {"P", "BT", "SpO2", "RF", "T", "GCS", "BS", "KFT", "EKG"}
RHYTHMS = {"stemi", "sinus", "staky", "sbrady", "af", "flutter", "svt", "vt", "vf", "asys", "av1", "av2a", "av2b", "av3", "ves"}

def vitals(raw, where, err, delta=False):
    """M: «P 96 · BT 150/90 · SpO2 96 · RF 20 · GCS 15 · T 36,8 · EKG af». X: samme nøkler med fortegn, f.eks. «P +10 · BT -10»."""
    out = {}
    for part in [x.strip() for x in raw.split("·") if x.strip()]:
        k, _, v = part.partition(" "); v = v.strip()
        if k not in VITKEYS: err.append(f"{where}: ukjent måling '{k}'"); continue
        if k in out: err.append(f"{where}: '{k}' står to ganger"); continue
        if delta:
            if k == "EKG" or not re.fullmatch(r"[+-]\d+(?:,\d+)?", v): err.append(f"{where}: X trenger tall med fortegn, f.eks. 'P +10' (fikk '{part}')"); continue
        elif k == "EKG":
            if v not in RHYTHMS: err.append(f"{where}: ukjent rytme '{v}'"); continue
        elif k == "BT":
            if not re.fullmatch(r"\d{2,3}/\d{2,3}|–", v): err.append(f"{where}: BT må være f.eks. 120/80 eller –"); continue
        elif not re.fullmatch(r"\d+(?:,\d+)?|–", v): err.append(f"{where}: '{part}' må være et tall eller –"); continue
        out[k] = v
    return out

def one(L, k, need=True):
    v = L.get(k, [])
    return (len(v) == 1) if need else (len(v) <= 1)

LABELS = {"kritisk": "k", "nyttig": "n", "unødvendig": "u", "skadelig": "s"}

def klinisk(KM, c, it, mv, w, err, warn, check_text):
    """Fyller standardmenyene med kasusets funn og tiltak. Gir (kx, kt). own = skrevet i kasuset (for rapporten)."""
    child = c["t"] == "barn"
    def fill(tpl):
        def sub(m):
            k = m[1]
            if k == "EKG":
                r, p = mv.get("EKG"), mv.get("P")
                if r == "af": return f"Atrieflimmer, {p} per minutt. Ingen ST-heving."
                if r and r not in ("sinus", "staky", "sbrady"): raise KeyError("EKG")
                if not p or p == "–": raise KeyError("P")
                n = float(p.replace(",", "."))
                kind = "Sinustakykardi" if n > (140 if child else 100) else "Sinusbradykardi" if n < (80 if child else 60) else "Sinusrytme"
                return f"{kind}, {p} per minutt." + ("" if child else " Ingen ST-forandringer.")
            if k == "GCS":
                if mv.get("GCS") not in (None, "15"): raise KeyError("GCS")
                return "Våken, følger med og søker foreldrene." if child else "Våken og orientert. GCS 15."
            v = mv.get(k)
            if v in (None, "–"): raise KeyError(k)
            return v
        for alt in tpl.split("|"):
            try: return re.sub(r"\{(\w+)\}", sub, alt)
            except KeyError: continue
        return None
    own = {}
    for raw in c["L"].get("K", []):
        parts = [x.strip() for x in raw.split("|")]
        if len(parts) not in (3, 4) or parts[0] not in KM["exam"] or not parts[2] or (len(parts) == 4 and parts[3] not in ("!", "x", "")):
            err.append(f"{w}: K må være 'A | undersøkelse | funn' med '| !' for nøkkelfunn eller '| x' for undersøkelse som bør unngås (fikk '{raw[:60]}')"); continue
        names = [e[0] for e in KM["exam"][parts[0]]]
        if parts[1] not in names: err.append(f"{w}: '{parts[1]}' finnes ikke i standardmenyen for {parts[0]} ({', '.join(names)})"); continue
        if (parts[0], parts[1]) in own: err.append(f"{w}: '{parts[1]}' står to ganger"); continue
        check_text(w, [parts[2]]); own[(parts[0], parts[1])] = (parts[2], parts[3] if len(parts) == 4 else "")
    kx = []
    for g, lst in KM["exam"].items():
        for e in lst:
            if (g, e[0]) in own:
                f, fl = own[(g, e[0])]; x = {"g": g, "n": e[0], "f": f, "own": 1}
                if fl == "!": x["k"] = 1
                if fl == "x": x["x"] = 1
            else:
                tpl = e[2] if child and len(e) > 2 else e[1]
                f = fill(tpl) if tpl else None
                if not f: err.append(f"{w}: '{e[0]}' ({g}) trenger et funn i kasuset (K), standardteksten passer ikke"); continue
                x = {"g": g, "n": e[0], "f": f}
            kx.append(x)
    ownt = {}
    for raw in c["L"].get("TT", []):
        parts = [x.strip() for x in raw.split("|")]
        if len(parts) != 4 or parts[0] not in KM["tiltak"] or parts[2] not in LABELS or not parts[3]:
            err.append(f"{w}: TT må være 'B | tiltak | kritisk/nyttig/unødvendig/skadelig | forklaring' (fikk '{raw[:60]}')"); continue
        names = [t[0] for t in KM["tiltak"][parts[0]]]
        if parts[1] not in names: err.append(f"{w}: tiltaket '{parts[1]}' finnes ikke i standardmenyen for {parts[0]} ({', '.join(names)})"); continue
        if (parts[0], parts[1]) in ownt: err.append(f"{w}: tiltaket '{parts[1]}' står to ganger"); continue
        check_text(w, [parts[3]]); ownt[(parts[0], parts[1])] = (LABELS[parts[2]], parts[3])
    kt = []
    for g, lst in KM["tiltak"].items():
        for t in lst:
            if (g, t[0]) in ownt: l, e = ownt[(g, t[0])]; kt.append({"g": g, "n": t[0], "l": l, "e": e, "own": 1})
            elif not t[1]: err.append(f"{w}: tiltaket '{t[0]}' ({g}) må merkes i kasuset (TT)")
            else: kt.append({"g": g, "n": t[0], "l": LABELS[t[1]], "e": t[2]})
    if not any(t["l"] == "k" for t in kt): warn.append(f"{w}: ingen kritiske tiltak")
    return kx, kt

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

    used_ids = {}
    def fixid(L, where):
        ids = L.get("ID", [])
        if not ids: return None
        if len(ids) != 1 or not re.fullmatch(r"[a-z0-9_-]+", ids[0]): err.append(f"{where}: ID må være én id"); return None
        if ids[0] in used_ids: err.append(f"{where}: ID {ids[0]} er brukt i {used_ids[ids[0]]}")
        used_ids[ids[0]] = where
        return ids[0]

    def check_text(where, texts):
        for txt in texts:
            if odd(txt): err.append(f"{where}: rare tegn {[hex(ord(c)) for c in odd(txt)]}")

    for f in sorted((proj / "mc").glob("*.txt")):
        for t, h, L, n in items(f):
            w = f"{f.name}:{n}"
            if t not in topics: err.append(f"{w}: ukjent tema '{t}'"); continue
            k, s, sp, r = head(h, w)
            Q, A, D, E, Hh, M, V = (L.get(x, []) for x in "QADEHMV")
            if not (one(L, "Q") and one(L, "A") and one(L, "E") and one(L, "H", False) and one(L, "M", False)) or not 2 <= len(D) <= 6 or len(V) > 3:
                err.append(f"{w}: trenger 1 Q, 1 A, 2–6 D, 1 E, høyst 3 V og høyst 1 H og 1 M"); continue
            if len({o.casefold() for o in A + D}) != len(A + D): err.append(f"{w}: like alternativer")
            if len({x.casefold() for x in Q + V}) != len(Q + V): err.append(f"{w}: V er lik Q eller en annen V")
            norm = re.sub(r"\W+", " ", Q[0].casefold()).strip()
            if norm in seen: err.append(f"{w}: duplikat av {seen[norm]}")
            seen[norm] = w
            check_text(w, Q + A + D + E + Hh + M + V)
            it = {"id": fixid(L, w) or f"{t}-{hashlib.sha1(Q[0].encode()).hexdigest()[:7]}", "t": t, "q": Q[0], "a": A[0], "d": D, "e": E[0]}
            for key, val in (("v", V), ("h", Hh[0] if Hh else ""), ("m", M[0] if M else ""), ("k", k), ("s", s), ("sp", sp), ("r", r)):
                if val: it[key] = val
            mc.append(it)

    exf = proj / "eksamen.txt"
    for t, h, L, n in (items(exf) if exf.exists() else []):
        w = f"eksamen.txt:{n}"
        k, s, sp, _ = head(h, w)
        if t not in topics or len(L.get("X", [])) != 1 or not L.get("P"): err.append(f"{w}: trenger gyldig tema, 1 X og P-linjer"); continue
        check_text(w, L["X"] + L["P"])
        it = {"id": fixid(L, w) or f"x-{t}-{hashlib.sha1(L['X'][0].encode()).hexdigest()[:7]}", "t": t, "q": L["X"][0], "p": L["P"]}
        for key, val in (("k", k), ("s", s), ("sp", sp)):
            if val: it[key] = val
        # Sensorveiledning: K = kjernepunktene (numrene på P-linjene som må med), F = vanlige feil.
        if L.get("K"):
            try: kp = sorted({int(x) - 1 for x in re.split(r"[,\s]+", L["K"][0].strip()) if x})
            except ValueError: kp = []
            if len(L["K"]) != 1 or not kp or any(i < 0 or i >= len(L["P"]) for i in kp): err.append(f"{w}: K må være numrene på kjernepunktene, f.eks. 'K: 1, 3'")
            else: it["kp"] = kp
        else: warn.append(f"{w}: mangler sensorveiledning (K)")
        if L.get("F"): check_text(w, L["F"]); it["vf"] = L["F"]
        ex.append(it)

    cf = proj / "caser.txt"
    kj = proj / "klinisk.json"
    KM = json.loads(kj.read_text(encoding="utf-8")) if kj.exists() else None
    report = []
    for c in (case_blocks(cf) if cf.exists() else []):
        w = f"caser.txt:{c['n']}"
        if c["t"] not in topics: err.append(f"{w}: ukjent tema '{c['t']}'"); continue
        if c["L"].get("U") or c["L"].get("X"): err.append(f"{w}: U og X brukes ikke lenger. Funn skrives som K, og pasienten blir ikke dårligere av feil svar."); continue
        if not one(c["L"], "T") or not c["L"].get("I") or len(c["steps"]) < 2 or not one(c["L"], "M", False) or not one(c["L"], "R", False) or not all(one(c["L"], x, False) for x in ("AMK", "SC", "N")):
            err.append(f"{w}: kasuset trenger T, minst én I, minst to ##-trinn og høyst én M, R, AMK, SC og N"); continue
        s, sp = sources(c["src"], w)
        steps = []
        for st in c["steps"]:
            L, sw = st["L"], f"caser.txt:{st['n']}"
            D, A, P = L.get("D", []), L.get("A", []), L.get("P", [])
            y = (L.get("Y") or ["valg"])[0].strip().lower()
            if L.get("X"): err.append(f"{sw}: X brukes ikke lenger (pasienten blir ikke dårligere av feil svar)"); continue
            if not (one(L, "Q") and one(L, "E") and all(one(L, x, False) for x in "SWHMFYL")):
                err.append(f"{sw}: trinnet trenger 1 Q, 1 E og høyst 1 S, 1 W, 1 M, 1 F, 1 H, 1 Y og 1 L"); continue
            # Y: valg (ett riktig svar), flere (velg alle som stemmer), tekst (kort skrivesvar med fasit-punkter) eller rekke (A-ene i riktig rekkefølge).
            # L: klinisk = bare på klinisk nivå, diag = arbeidsdiagnosen som stilles etter ABCDE på klinisk nivå (og vises på eksamensnivå).
            # Trinn med S er hendelser. W forklarer hvorfor pasienten endrer seg, så det ikke blir uklart om det var noe studenten gjorde.
            if y not in ("valg", "flere", "tekst", "rekke"): err.append(f"{sw}: Y må være valg, flere, tekst eller rekke"); continue
            if y == "valg" and (len(A) != 1 or not 2 <= len(D) <= 4): err.append(f"{sw}: valg trenger 1 A og 2–4 D"); continue
            if y == "flere" and (not 2 <= len(A) <= 4 or not 2 <= len(D) <= 4): err.append(f"{sw}: flere trenger 2–4 A og 2–4 D"); continue
            if y == "tekst" and (A or D or not 2 <= len(P) <= 5): err.append(f"{sw}: tekst trenger 2–5 P og ingen A eller D"); continue
            if y == "rekke" and (D or P or not 3 <= len(A) <= 5): err.append(f"{sw}: rekke trenger 3–5 A i riktig rekkefølge og ingen D eller P"); continue
            if L.get("L") and L["L"][0].strip().lower() not in ("klinisk", "eksamen", "diag"): err.append(f"{sw}: L må være klinisk, eksamen eller diag"); continue
            if L.get("W") and not L.get("S"): err.append(f"{sw}: W (årsak) hører til en hendelse med S")
            if len({o.casefold() for o in A + D}) != len(A + D): err.append(f"{sw}: like alternativer")
            check_text(sw, sum((L.get(x, []) for x in "SWQADEHFP"), []))
            step = {"q": L["Q"][0], "e": L["E"][0]}
            if y == "valg": step.update(a=A[0], d=D)
            elif y == "flere": step.update(y="flere", a=A, d=D)
            elif y == "rekke": step.update(y="rekke", a=A)
            else: step.update(y="tekst", p=P)
            if L.get("L"): step["lv"] = L["L"][0].strip().lower()
            if L.get("S"): step["s"] = L["S"][0]
            if L.get("W"): step["w"] = L["W"][0]
            if L.get("H"): step["h"] = L["H"][0]
            if L.get("F"): step["f"] = L["F"][0]
            if L.get("M"): vitals(L["M"][0], sw, err); step["m"] = L["M"][0]
            steps.append(step)
        if sum(1 for x in steps if x.get("lv") == "diag") > 1: err.append(f"{w}: høyst ett trinn kan ha L: diag")
        check_text(w, c["L"]["T"] + c["L"]["I"])
        it = {"id": f"c-{c['id']}", "t": c["t"], "title": c["L"]["T"][0], "intro": "\n".join(c["L"]["I"]), "steps": steps}
        if c["L"].get("R"):
            col, _, why = c["L"]["R"][0].partition("|"); col = col.strip().lower()
            if col not in ("rød", "oransje", "gul", "grønn") or not why.strip(): err.append(f"{w}: R må være 'rød | forklaring' (rød, oransje, gul eller grønn)")
            else: it["r"] = {"c": col, "e": why.strip()}
        mv = {}
        if c["L"].get("M"): mv = vitals(c["L"]["M"][0], w, err); it["m"] = c["L"]["M"][0]
        # Klinisk nivå: standardmenyene fra klinisk.json, med funn (K) og tiltak (TT) fra kasuset. Det som mangler, får standardteksten.
        if c["L"].get("K") or c["L"].get("TT") or c["L"].get("AMK"):
            if not KM: err.append(f"{w}: klinisk del (K/TT/AMK) krever klinisk.json"); continue
            kx, kt = klinisk(KM, c, it, mv, w, err, warn, check_text)
            it.update(kx=kx, kt=kt, kn=dict(KM["n"]))
            if c["L"].get("N"):
                for part in [x.strip() for x in c["L"]["N"][0].split("·") if x.strip()]:
                    g, _, v = part.partition(" ")
                    if g not in KM["tiltak"] or not v.strip().isdigit() or not 1 <= int(v) <= 6: err.append(f"{w}: N må være f.eks. 'A 2 · C 3' (fikk '{part}')"); continue
                    it["kn"][g] = int(v)
            for g, n in it["kn"].items():
                k = sum(1 for t in kt if t["g"] == g and t["l"] == "k")
                if k > n: err.append(f"{w}: {g} har {k} kritiske tiltak, men N er {n}")
            if not c["L"].get("AMK") or not c["L"].get("SC"): err.append(f"{w}: klinisk del trenger AMK (meldingen) og SC (det du ser når du kommer)")
            else: it["amk"] = c["L"]["AMK"][0]; it["sc"] = c["L"]["SC"][0]; check_text(w, [it["amk"], it["sc"]])
            if not any(x.get("lv") == "diag" for x in steps): warn.append(f"{w}: ingen arbeidsdiagnose (L: diag) på klinisk nivå")
            report.append((it, kx, kt))
        if s: it["s"] = s
        if sp: it["sp"] = sp
        cs.append(it)
    if report:
        rp = pathlib.Path("/tmp/klinisk_rapport.txt"); lines = []
        for it, kx, kt in report:
            lines.append(f"\n=== {it['id']} · {it['title']}  N: " + " · ".join(f"{g} {n}" for g, n in it["kn"].items()))
            for g in KM["exam"]:
                lines.append(f"  [{g}] " + " | ".join(f"{x['n']}{'!' if x.get('k') else ''}{'x' if x.get('x') else ''}{'' if x.get('own') else '*'}: {x['f']}" for x in kx if x["g"] == g))
            for g in KM["tiltak"]:
                lines.append(f"  <{g}> " + " | ".join(f"{t['n']} = {t['l'].upper()}{'' if t.get('own') else '*'} ({t['e']})" for t in kt if t["g"] == g))
        rp.write_text("\n".join(lines), encoding="utf-8")
        for it, kx, kt in report:
            for x in kx: x.pop("own", None)
            for t in kt: t.pop("own", None)
    if len({i["id"] for i in mc + ex + cs}) != len(mc + ex + cs): err.append("id-kollisjon")

    th = []
    for key, label in themes.items():
        tagged = [i for i in mc + ex if key in i.get("k", [])]
        codes = {s["c"] for i in tagged for s in i.get("s", [])}
        th.append({"id": key, "label": label, "exams": [c for c in exams if c in codes],
                   "nMc": sum(1 for i in mc if key in i.get("k", [])), "nEx": sum(1 for i in ex if key in i.get("k", []))})

    print(f"Flervalg {len(mc)} (fra eksamen {sum(1 for q in mc if q.get('s'))}, studiekilder {sum(1 for q in mc if q.get('sp') and not q.get('s'))}) · kort {len(ex)} · kasuser {len(cs)} ({sum(len(c['steps']) for c in cs)} trinn, {sum(1 for c in cs if c.get('m'))} med monitor)")
    for t in cfg["topics"]:
        print(f"  {t['id']:<12}{sum(q['t'] == t['id'] for q in mc):>4} flervalg {sum(c['t'] == t['id'] for c in ex):>3} kort")
    ew = [len(q["e"].split()) for q in mc]
    print(f"Varianter: {sum(1 for q in mc if q.get('v'))} spørsmål har annen ordlyd ({sum(len(q.get('v', [])) for q in mc)} V) · {sum(1 for q in mc if len(q['d']) > 3)} har flere enn 3 distraktorer")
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

    data = {k: cfg.get(k, d) for k, d in (("title", ""), ("appName", cfg["title"]), ("subtitle", ""), ("brand", ""), ("storageKey", "eksamen"),
                                          ("groups", []), ("topics", []), ("exams", []), ("studySources", []))}
    # Eksamenssettene sendes uten filnavn og etiketter: appen viser «Prøveeksamen 1, 2 …», og årstallet brukes bare til å gruppere settene.
    def egroup(e):
        m = re.search(r"\b(20\d\d)\b", str(e.get("label", "")) + " " + str(e.get("file", "")))
        if m: return m[1]
        m = re.search(r"[HV](\d\d)\b", str(e.get("code", "")))
        return "20" + m[1] if m else e["code"]
    data["exams"] = [{"code": e["code"], "group": str(e.get("group") or egroup(e))} for e in data["exams"]]
    # noBookRefs: appen viser ingen henvisninger til lærebøker eller sider. Lesehenvisninger, sidetall og kildelister tas ut av dataene.
    if cfg.get("noBookRefs"):
        def nopages(d): return re.sub(r"\(\s*\)", "", re.sub(r"\(\s*(?:s\.|kap\.)[^)]*\)", "", re.sub(r",[^,;()]*?(?:\bs\.|\bkap\.)[^,;)]*", "", str(d)))).strip()
        data["topics"] = [{k: v for k, v in t.items() if k != "read"} for t in data["topics"]]
        data["studySources"] = []
        for q in mc + ex:
            q.pop("r", None)
            for src in q.get("s", []): src["d"] = nopages(src["d"])
            if q.get("sp"): q["sp"] = [{"c": "S", "d": ""}] * len(q["sp"])
        left = [t for t in json.dumps({k: data[k] for k in ("topics",)} | {"mc": mc, "ex": ex}, ensure_ascii=False).split('"') if re.search(r"\b(?:s\.\s?\d|kap\.\s?\d)", t)]
        print(f"Uten bokhenvisninger: {len(left)} tekster med sidetall igjen" + (f": {left[:3]}" if left else ""))
    # mixMocks: dataene sier ikke hvilken eksamen eller hvilket år en oppgave kommer fra (kodene blir E1, E2 …, oppgavene nummereres på nytt),
    # og prøveeksamenene settes sammen av oppgaver fra flere eksamener i stedet for å følge oppsettet til én eksamen.
    if cfg.get("mixMocks"):
        def tkey(d): return str(d or "").split(" (")[0].strip()
        def wof(d):
            m = re.search(r"\((\d+(?:[.,]\d+)?)\s*(?:p\b|%|poeng)", str(d or ""), re.I)
            return float(m[1].replace(",", ".")) if m else None
        def oof(d):
            s = str(d or ""); dl = re.search(r"Del\s*(\d+)", s, re.I); o = re.search(r"oppg\.?\s*(\d+)", s, re.I); k = re.search(r"kortsvar\s*(\d+)", s, re.I)
            return (int(dl[1]) * 100 if dl else 0) + (int(o[1]) if o else 500 + int(k[1]) if k else 999)
        codes = [e["code"] for e in data["exams"]]
        cmap = {c: f"E{i + 1}" for i, c in enumerate(codes)}
        keys = {}
        for q in mc + ex:
            for s in q.get("s", []): keys.setdefault(s["c"], {}).setdefault(tkey(s["d"]), oof(s["d"]))
        tnum = {c: {k: i + 1 for i, (k, _) in enumerate(sorted(v.items(), key=lambda kv: (kv[1], kv[0])))} for c, v in keys.items()}
        per = {}
        for it in ex:
            for s in it.get("s", []): per.setdefault(s["c"], []).append((it["id"], wof(s["d"])))
        nw, sizes = {}, []
        for c, arr in per.items():
            known = [w for _, w in arr if w]; dflt = min(known) if known else 1
            tot = sum(w or dflt for _, w in arr) or 1
            for tid, w in arr: nw[tid] = max(nw.get(tid, 0), 100 * (w or dflt) / tot)
            sizes.append(len(arr))
        topo = {t["id"]: i for i, t in enumerate(data["topics"])}
        exid = {it["id"]: it for it in ex}
        # Fast rekkefølge (tema, vekt, hash) og slangedeling gir sett med jevn fordeling av tema og vekt, og samme sett fra bygg til bygg.
        pool = sorted(nw, key=lambda tid: (topo.get(exid[tid]["t"], 99), -nw[tid], hashlib.sha1(tid.encode()).hexdigest()))
        size = max(8, min(20, round(statistics.median(sizes)))) if sizes else 12
        nm = max(2, round(len(pool) / size)) if pool else 0
        buckets = [[] for _ in range(nm)]
        for i, tid in enumerate(pool):
            r, k = divmod(i, nm); buckets[k if r % 2 == 0 else nm - 1 - k].append(tid)
        for b in buckets: b.sort(key=lambda tid: (topo.get(exid[tid]["t"], 99), pool.index(tid)))
        data["mocks"] = [{"id": f"p{i + 1}", "ids": b, "w": {tid: round(nw[tid], 1) for tid in b}} for i, b in enumerate(buckets) if b]
        # Poeng på en felles skala: andel av den opprinnelige eksamenen, som poeng av 100 (eksamenene brukte både poeng og prosent).
        share = {}
        for c, arr in per.items():
            known = [w for _, w in arr if w]; dflt = min(known) if known else 1
            tot = sum(w or dflt for _, w in arr) or 1
            for it in ex:
                for s in it.get("s", []):
                    if s["c"] == c: share[(c, tkey(s["d"]))] = max(1, round(100 * (wof(s["d"]) or dflt) / tot))
        for q in mc + ex:
            for s in q.get("s", []):
                key = (s["c"], tkey(s["d"]))
                s["d"] = f"oppg. {tnum[s['c']][key[1]]}" + (f" ({share[key]} p)" if q in ex and key in share else "")
                s["c"] = cmap.get(s["c"], s["c"])
        for x in th: x["exams"] = [cmap.get(c, c) for c in x["exams"]]
        data["exams"] = [{"code": cmap[c]} for c in codes]
        print(f"Prøveeksamener: {len(data['mocks'])} blandede sett med {[len(b) for b in buckets]} oppgaver")
    data.update(themes=th, mc=mc, ex=ex, cases=cs, features=cfg.get("features", {}), built=date.today().isoformat())
    # endringer.json: ukens rettelser (versjon, notater til testerne og rapportnumrene som er rettet). Nettversjonen markerer rapportene som rettet ved opplasting.
    ef = proj / "endringer.json"
    if ef.exists():
        en = json.loads(ef.read_text(encoding="utf-8"))
        if not isinstance(en, dict) or not en.get("versjon"): raise SystemExit("endringer.json må ha en versjon, f.eks. {\"versjon\": \"Uke 47\", \"notater\": [...], \"rettet\": [12, 15]}")
        data["endringer"] = {"versjon": str(en["versjon"]), "notater": [str(x) for x in en.get("notater", [])][:6], "rettet": [int(x) for x in en.get("rettet", [])]}
        print(f"Endringer: {data['endringer']['versjon']} · {len(data['endringer']['rettet'])} rettede rapporter")
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    page = tpl.read_text(encoding="utf-8")
    page = re.sub(r"<title>.*?</title>", lambda m: "<title>" + HTML.escape(cfg["title"]) + "</title>", page, count=1, flags=re.S)
    # Merkenavnet (intro og logo) og lagringsnøkkelen (fargemodus før skriptene er lastet) settes inn i malen.
    brand = cfg.get("brand") or cfg.get("appName") or cfg["title"]
    page = page.replace("__BRAND__", HTML.escape(brand)).replace("__STORAGE_KEY__", json.dumps(cfg.get("storageKey", "eksamen")))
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
