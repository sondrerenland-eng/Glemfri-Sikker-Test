#!/usr/bin/env python3
"""Bygg en flashcard-app (flervalg + eksamenskort) fra enkle tekstfiler.

Bruk:
    python3 build_app.py <prosjektmappe> <template.html> <ut.html> [--strict]

Prosjektmappen inneholder:
    config.json      tittel, grupper, tema, eksamener og gjengangertema
    mc/*.txt         flervalgsspørsmål
    eksamen.txt      (valgfri) tidligere eksamensoppgaver som flashcards

Format for flervalg (blokker skilt av en ny "##"-linje):
    @topic <tema-id>
    ## <nøkler;...|-> | <kilder;...|-> | <sidehenvisning|->
    Q: Spørsmål
    A: Riktig svar
    D: Distraktor
    D: Distraktor
    D: Distraktor
    E: Forklaring

Format for eksamenskort:
    @topic <tema-id>
    ## <nøkler;...|-> | <kilder;...>
    X: Eksamensoppgaven
    P: Nøkkelpunkt
    P: Nøkkelpunkt

En kilde skrives som "<kode> <detalj>", f.eks. "301-H25 oppg. 4 (10 %)". Koder fra
config.exams er eksamener; koder fra config.studySources (f.eks. studiespørsmål) vises
som egen kilde og teller ikke som eksamen.
"""
import hashlib
import json
import pathlib
import re
import sys
import unicodedata
from datetime import date


def fail(msg):
    print("FEIL:", msg)
    sys.exit(1)


def odd_chars(text):
    bad = []
    for ch in text:
        cat = unicodedata.category(ch)
        if cat == "Cf" or cat == "Co" or cat == "Cc" and ch not in "\n\t":
            bad.append(ch)
        elif ch.isalpha():
            name = unicodedata.name(ch, "")
            if "LATIN" not in name and "GREEK" not in name:
                bad.append(ch)
    return bad


def split_list(s):
    s = s.strip()
    if not s or s == "-":
        return []
    return [x.strip() for x in s.split(";") if x.strip()]


def parse_sources(raw, exam_codes, study_codes, where, errors):
    """Skiller eksamenskilder (s) fra andre kilder som studiespørsmål (sp)."""
    out, study = [], []
    for part in split_list(raw):
        code, _, detail = part.partition(" ")
        if code in exam_codes:
            out.append({"c": code, "d": detail.strip()})
        elif code in study_codes:
            study.append({"c": code, "d": detail.strip()})
        else:
            errors.append(f"{where}: ukjent kildekode '{code}'")
    return out, study


def parse_keys(raw, themes, where, warnings):
    keys = []
    for k in re.split(r"[;,]", raw):
        k = k.strip()
        if not k or k == "-":
            continue
        if k not in themes:
            warnings.append(f"{where}: nøkkel '{k}' er ikke et gjengangertema (fjernet)")
            continue
        keys.append(k)
    return keys


def blocks(path):
    """Gir (topic, header, [(prefix, tekst)], linjenr) for hver blokk."""
    topic = None
    cur = None
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        s = line.strip()
        if not s:
            continue
        if s.startswith("@topic"):
            if cur:
                yield cur
                cur = None
            topic = s.split(None, 1)[1].strip()
            continue
        if s.startswith("## ") or s == "##":
            if cur:
                yield cur
            cur = (topic, s[2:].strip(), [], n)
            continue
        m = re.match(r"^([A-Z]):\s*(.*)$", s)
        if not m or cur is None:
            raise ValueError(f"{path.name}:{n}: uventet linje: {s[:60]}")
        cur[2].append((m.group(1), m.group(2).strip()))
    if cur:
        yield cur


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    strict = "--strict" in sys.argv
    if len(args) != 3:
        print(__doc__)
        sys.exit(2)
    proj, template, out = (pathlib.Path(a) for a in args)
    cfg = json.loads((proj / "config.json").read_text(encoding="utf-8"))

    topics = {t["id"]: t for t in cfg["topics"]}
    groups = {g["id"]: g for g in cfg["groups"]}
    exam_codes = {e["code"] for e in cfg["exams"]}
    study_codes = {e["code"] for e in cfg.get("studySources", [])}
    if exam_codes & study_codes:
        fail("samme kode brukt både som eksamen og studiekilde")
    themes = cfg.get("themes", {})
    errors, warnings = [], []

    for t in cfg["topics"]:
        if t["group"] not in groups:
            errors.append(f"tema {t['id']}: ukjent gruppe {t['group']}")

    # ---------- flervalg ----------
    mc, seen_q, ids = [], {}, set()
    for f in sorted((proj / "mc").glob("*.txt")):
        for topic, header, lines, n in blocks(f):
            where = f"{f.name}:{n}"
            if topic not in topics:
                errors.append(f"{where}: ukjent tema '{topic}'")
                continue
            parts = [p.strip() for p in header.split("|")] + ["-", "-", "-"]
            keys = parse_keys(parts[0], themes, where, warnings)
            src, sp = parse_sources(parts[1], exam_codes, study_codes, where, errors)
            ref = "" if parts[2] in ("", "-") else parts[2]
            q = [t for p, t in lines if p == "Q"]
            a = [t for p, t in lines if p == "A"]
            d = [t for p, t in lines if p == "D"]
            e = [t for p, t in lines if p == "E"]
            if len(q) != 1 or len(a) != 1 or len(e) != 1 or not (2 <= len(d) <= 4):
                errors.append(f"{where}: trenger 1 Q, 1 A, 2–4 D og 1 E (fikk {len(q)}/{len(a)}/{len(d)}/{len(e)})")
                continue
            q, a, e = q[0], a[0], e[0]
            opts = [a] + d
            if len({o.casefold() for o in opts}) != len(opts):
                errors.append(f"{where}: like svaralternativer")
            norm = re.sub(r"\W+", " ", q.casefold()).strip()
            if norm in seen_q:
                errors.append(f"{where}: duplikat av spørsmål i {seen_q[norm]}")
            seen_q[norm] = where
            for txt in [q, e] + opts:
                bad = odd_chars(txt)
                if bad:
                    errors.append(f"{where}: rare tegn {[hex(ord(c)) for c in bad]} i «{txt[:40]}…»")
            if len(q) > 260:
                warnings.append(f"{where}: langt spørsmål ({len(q)} tegn)")
            if len(e) > 480:
                warnings.append(f"{where}: lang forklaring ({len(e)} tegn)")
            qid = f"{topic}-{hashlib.sha1(q.encode()).hexdigest()[:7]}"
            if qid in ids:
                errors.append(f"{where}: id-kollisjon {qid}")
            ids.add(qid)
            item = {"id": qid, "t": topic, "q": q, "a": a, "d": d, "e": e}
            if keys:
                item["k"] = keys
            if src:
                item["s"] = src
            if ref:
                item["r"] = ref
            if sp:
                item["sp"] = sp
            mc.append(item)

    # ---------- eksamenskort ----------
    ex = []
    exf = proj / "eksamen.txt"
    if exf.exists():
        for topic, header, lines, n in blocks(exf):
            where = f"{exf.name}:{n}"
            if topic not in topics:
                errors.append(f"{where}: ukjent tema '{topic}'")
                continue
            parts = [p.strip() for p in header.split("|")] + ["-", "-"]
            keys = parse_keys(parts[0], themes, where, warnings)
            src, sp = parse_sources(parts[1], exam_codes, study_codes, where, errors)
            x = [t for p, t in lines if p == "X"]
            pts = [t for p, t in lines if p == "P"]
            if len(x) != 1 or not pts:
                errors.append(f"{where}: trenger 1 X og minst 1 P")
                continue
            for txt in x + pts:
                bad = odd_chars(txt)
                if bad:
                    errors.append(f"{where}: rare tegn {[hex(ord(c)) for c in bad]}")
            xid = f"x-{topic}-{hashlib.sha1(x[0].encode()).hexdigest()[:7]}"
            item = {"id": xid, "t": topic, "q": x[0], "p": pts}
            if keys:
                item["k"] = keys
            if src:
                item["s"] = src
            if sp:
                item["sp"] = sp
            ex.append(item)

    # ---------- gjengangere ----------
    theme_list = []
    for key, label in themes.items():
        codes = set()
        for it in mc + ex:
            if key in it.get("k", []):
                codes.update(s["c"] for s in it.get("s", []))
        n_mc = sum(1 for it in mc if key in it.get("k", []))
        n_ex = sum(1 for it in ex if key in it.get("k", []))
        if n_mc == 0 and n_ex == 0:
            warnings.append(f"gjenganger '{key}' har ingen spørsmål")
        order = [e["code"] for e in cfg["exams"]]
        theme_list.append({"id": key, "label": label, "exams": [c for c in order if c in codes],
                           "nMc": n_mc, "nEx": n_ex})

    # ---------- rapport ----------
    print(f"Flervalg: {len(mc)}   Eksamenskort: {len(ex)}")
    print(f"  Fra eksamen: {sum(1 for q in mc if q.get('s'))} flervalg · "
          f"fra studiekilder: {sum(1 for q in mc if q.get('sp') and not q.get('s'))} flervalg, "
          f"{sum(1 for c in ex if c.get('sp') and not c.get('s'))} kort")
    for g in cfg["groups"]:
        tids = [t["id"] for t in cfg["topics"] if t["group"] == g["id"]]
        print(f"  {g['name']}: {sum(1 for q in mc if q['t'] in tids)} flervalg, "
              f"{sum(1 for q in ex if q['t'] in tids)} kort")
        for tid in tids:
            print(f"    {tid:<10} {sum(1 for q in mc if q['t'] == tid):>3} flervalg  "
                  f"{sum(1 for q in ex if q['t'] == tid):>3} kort")
    longest = [q for q in mc if len(q["a"]) > max(len(x) for x in q["d"])]
    print(f"Riktig svar er det lengste alternativet i {len(longest)}/{len(mc)} "
          f"({100 * len(longest) // max(1, len(mc))} %). Bør helst være under ~40 %.")
    much = [q for q in mc if len(q["a"]) > 1.6 * max(len(x) for x in q["d"])]
    if much:
        print(f"  {len(much)} spørsmål der riktig svar er > 1,6 × lengste distraktor:")
        for q in much[:60]:
            print(f"    - {q['id']}: {q['q'][:70]}")
    print("Gjengangere (antall eksamener):")
    for th in sorted(theme_list, key=lambda t: -len(t["exams"])):
        print(f"  {len(th['exams'])}  {th['label']}  ({th['nMc']} flervalg, {th['nEx']} kort)")
    for w in warnings:
        print("ADVARSEL:", w)
    for e in errors:
        print("FEIL:", e)
    if errors or (strict and warnings):
        sys.exit(1)

    data = {
        "title": cfg["title"], "appName": cfg.get("appName", cfg["title"]),
        "subtitle": cfg.get("subtitle", ""), "storageKey": cfg["storageKey"],
        "groups": cfg["groups"], "topics": cfg["topics"], "exams": cfg["exams"],
        "studySources": cfg.get("studySources", []),
        "themes": theme_list, "mc": mc, "ex": ex, "built": date.today().isoformat(),
    }
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = template.read_text(encoding="utf-8")
    for ph in ("__DECK_DATA__", "__TITLE__"):
        if ph not in html:
            fail(f"malen mangler plassholderen {ph}")
    html = html.replace("__TITLE__", cfg["title"]).replace("__DECK_DATA__", blob)
    out.write_text(html, encoding="utf-8")
    print(f"Skrev {out} ({len(html) // 1024} KB)")


if __name__ == "__main__":
    main()
