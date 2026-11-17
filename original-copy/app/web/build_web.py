#!/usr/bin/env python3
"""Lager nettversjonen av Glemfri (installerbar app med innlogging) fra Claude-byggingen.

Bruk: python3 build_web.py <claude-bygg-mappe> <ut-mappe> [config.json]
  <claude-bygg-mappe>  mappe med index.html og deck.js fra build.py
  <ut-mappe>           får en mappe «nettside» (lastes opp til Netlify) og «innhold/deck.json» (lastes opp i adminpanelet)
  config.json          valgfri: {"url": "...", "key": "...", "adminName": "Sondre"}; ellers settes plassholdere inn

Spørsmålene legges aldri i nettsidemappen. De ligger i deck.json, som lastes opp til den låste lagringsbøtta i Supabase.
"""
import hashlib, json, pathlib, re, shutil, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
SUPA = pathlib.Path("/tmp/webbuild/node_modules/@supabase/supabase-js/dist/umd/supabase.js")


def h(b):
    return hashlib.sha1(b if isinstance(b, bytes) else b.encode()).hexdigest()[:10]


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    cfg = json.loads(pathlib.Path(sys.argv[3]).read_text(encoding="utf-8")) if len(sys.argv) > 3 else {}
    page = (src / "index.html").read_text(encoding="utf-8")
    deckjs = (src / "deck.js").read_text(encoding="utf-8")
    m = re.match(r"\s*window\.DECK=(.*);\s*$", deckjs, re.S)
    if not m:
        raise SystemExit("deck.js har ikke formen window.DECK={...};")
    deck = json.loads(m[1])
    brand = deck.get("brand") or deck.get("appName") or "Glemfri"

    # Appkoden er det siste innebygde skriptet. Den flyttes til app.js og startes av gate.js etter innlogging.
    scripts = list(re.finditer(r"<script>(.*?)</script>", page, re.S))
    if not scripts:
        raise SystemExit("Fant ikke appskriptet i index.html")
    last = scripts[-1]
    app_js = last[1].strip() + "\n"
    page = page[:last.start()] + "__GATE__" + page[last.end():]
    page = re.sub(r'[ \t]*<script id="deck-data" type="application/json">.*?</script>\n?', "", page, flags=re.S)
    page = re.sub(r'[ \t]*<script src="deck\.js"></script>\n?', "", page)
    page = re.sub(r"<title>.*?</title>", f"<title>{brand}</title>", page, count=1, flags=re.S)

    site = out / "nettside"
    if site.exists():
        shutil.rmtree(site)
    (site / "vendor").mkdir(parents=True)
    (site / "icons").mkdir()
    (out / "innhold").mkdir(parents=True, exist_ok=True)

    # Ikoner: logoen på merkefargen, tegnet med Chromium.
    icons(site / "icons")

    appver = h(app_js)
    # Byggnummer: endres når appen, innloggingen, service workeren eller oppsettet endres. Appen sammenligner med version.json.
    gate_src, sw_src = (HERE / "gate.js").read_text(encoding="utf-8"), (HERE / "sw.js").read_text(encoding="utf-8")
    build = h(app_js + gate_src + sw_src + json.dumps(cfg, sort_keys=True) + brand)
    gate = gate_src.replace("__APPVER__", appver).replace("__BUILD__", build)
    (site / "app.js").write_text(app_js, encoding="utf-8")
    (site / "gate.js").write_text(gate, encoding="utf-8")
    shutil.copy(SUPA, site / "vendor" / "supabase.js")
    conf = {"url": cfg.get("url", "https://DIN-PROSJEKT-ID.supabase.co"), "key": cfg.get("key", "DIN-PUBLISHABLE-KEY"),
            "adminName": cfg.get("adminName", "Sondre"), "appName": brand, "subtitle": "Øv kort. Husk lenge."}
    (site / "config.js").write_text("// Supabase: Project URL og Publishable key (sb_publishable_…). Aldri secret key.\nwindow.GLEMFRI_CONFIG = " + json.dumps(conf, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")

    head = f"""<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="theme-color" content="#eef2f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#070a09" media="(prefers-color-scheme: dark)">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{brand}">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="description" content="{brand}: øv til eksamen med flervalg, fritekst og kasuser.">
"""
    page = page.replace("</title>\n", "</title>\n" + head, 1)
    gv = h(gate + conf["url"])
    page = page.replace("__GATE__", f'<script src="config.js?v={gv}"></script>\n<script src="vendor/supabase.js?v={h(SUPA.read_bytes())}"></script>\n<script src="gate.js?v={gv}"></script>')
    (site / "index.html").write_text(page, encoding="utf-8")

    (site / "manifest.webmanifest").write_text(json.dumps({
        "name": brand, "short_name": brand, "description": "Øv til eksamen med flervalg, fritekst og kasuser.",
        "lang": "nb", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait",
        "background_color": "#eef2f0", "theme_color": "#eef2f0",
        "icons": [
            {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}
        ]
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    shell = ["./", "index.html", "app.js?v=" + appver, "gate.js?v=" + gv, "config.js?v=" + gv, "vendor/supabase.js?v=" + h(SUPA.read_bytes()),
             "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/badge-96.png"]
    ver = h(page + app_js + gate)
    sw = sw_src.replace("__VER__", ver).replace("__SHELL__", json.dumps(shell))
    (site / "sw.js").write_text(sw, encoding="utf-8")
    (site / "version.json").write_text(json.dumps({"build": build, "app": appver}), encoding="utf-8")
    (site / "_headers").write_text("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
/index.html
  Cache-Control: no-cache
/
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/version.json
  Cache-Control: no-cache
/config.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
""", encoding="utf-8")

    (out / "innhold" / "deck.json").write_text(json.dumps(deck, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # Sikkerhetssjekk: ingen spørsmålstekst i nettsidemappen.
    probe = [q["q"] for q in deck["mc"][:40]] + [x["q"] for x in deck["ex"][:20]]
    leak = [p for p in probe for f in site.rglob("*") if f.is_file() and f.suffix in (".js", ".html", ".json", ".webmanifest") and p in f.read_text(encoding="utf-8", errors="ignore")]
    if leak:
        raise SystemExit(f"Spørsmål havnet i nettsidemappen: {leak[:2]}")
    zp = shutil.make_archive(str(out / "glemfri-nettside"), "zip", site)
    shutil.copy(HERE / "paminnelser.ts", out / "paminnelser.ts")
    shutil.copy(HERE / "oppsett.sql", out / "oppsett.sql")
    sizes = ", ".join(f"{p.relative_to(site)} {p.stat().st_size // 1024} KB" for p in sorted(site.rglob("*")) if p.is_file() and p.stat().st_size > 20000)
    print(f"Nettside: {site} ({sizes})\nZip: {zp}\nInnhold: {out / 'innhold' / 'deck.json'} ({(out / 'innhold' / 'deck.json').stat().st_size // 1024} KB, {len(deck['mc'])} flervalg, {len(deck['ex'])} fritekst)")
    if "DIN-" in conf["url"]:
        print("Merk: config.js har plassholdere. Kjør på nytt med config.json når Supabase-prosjektet finnes.")


def icons(dst):
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#16a26a"/><stop offset="1" stop-color="#0a6b45"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 258) scale(SCALE) translate(-12.95 -11.5)">
<path d="M4.5 7c1.1 5.5 2.5 8.5 4.5 9V8c1.6 3.6 3 4.8 5 5V8.5c1.8 1.5 3.6 2 5.5 2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="19.5" cy="10.5" r="1.9" fill="#ffd21f"/></g></svg>"""
    tmp = pathlib.Path("/tmp/glemfri_icons"); tmp.mkdir(exist_ok=True)
    jobs = [("icon-512.png", 512, 16.5), ("icon-192.png", 192, 16.5), ("apple-touch-icon.png", 180, 16.5), ("maskable-512.png", 512, 12.5), ("badge-96.png", 96, 19)]
    # Lite ikon i statuslinjen på Android: bare merket, hvitt på gjennomsiktig.
    badge = re.sub(r'<rect[^>]*/>', '', svg).replace('fill="#ffd21f"', 'fill="#fff"')
    for name, size, scale in jobs:
        (tmp / (name + ".svg")).write_text((badge if name.startswith("badge") else svg).replace("SCALE", str(scale)), encoding="utf-8")
    script = tmp / "render.js"
    script.write_text("""const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
for (const [name, size] of JSON.parse(process.argv[2])) {
  const svg = require('fs').readFileSync('""" + str(tmp) + """/' + name + '.svg', 'utf8');
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await p.screenshot({ path: '""" + str(dst) + """/' + name, clip: { x: 0, y: 0, width: size, height: size }, omitBackground: name.startsWith('badge') });
} await b.close(); })();""", encoding="utf-8")
    subprocess.run(["node", str(script), json.dumps([[n, s] for n, s, _ in jobs])], check=True)


if __name__ == "__main__":
    main()
