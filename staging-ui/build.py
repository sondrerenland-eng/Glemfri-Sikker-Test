#!/usr/bin/env python3
"""Build a safe UI shell from READ-ONLY original CSS and markup.

Does not execute or publish the original JavaScript, question deck or service worker.
Does not modify any original Glemfri or copied reference file.
"""
import hashlib
import json
import pathlib
import sys
import tomllib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "original-copy/app/assets/src/1_head.html"
STAGE = ROOT / "staging-ui"
OUTPUT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else STAGE / "dist"

EXPECTED = "18ae89ea10418fd8bea62ab995e8282213d43b79"
source_bytes = SOURCE.read_bytes()
git_blob = hashlib.sha1(b"blob " + str(len(source_bytes)).encode() + b"\0" + source_bytes).hexdigest()
if git_blob != EXPECTED:
    raise SystemExit("SECURITY FAIL: copied original UI source was changed")
original = source_bytes.decode("utf8")
marker = '<script id="deck-data"'
if original.count(marker) != 1:
    raise SystemExit("SECURITY FAIL: source structure changed")
html = original.split(marker, 1)[0]
for required in ('id="tabbar"', 'id="splash"', '<main class="app" id="app"></main>'):
    if required not in html:
        raise SystemExit("SECURITY FAIL: missing original UI element " + required)
html = html.replace("__TITLE__", "Glemfri – sikker test").replace("__BRAND__", "Glemfri")
html = html.replace("__STORAGE_KEY__", json.dumps("glemfri-sikker-ui"))
html = html.replace("<head>", '<head>\n<meta name="robots" content="noindex,nofollow,noarchive">', 1)
html += '<script type="module" src="./secure-app.js"></script>\n</body></html>\n'
environment = tomllib.loads((ROOT / "netlify.toml").read_text(encoding="utf8"))["build"]["environment"]
url = environment["SUPABASE_URL"]
key = environment["SUPABASE_PUBLISHABLE_KEY"]
if url != "https://xeljauaqczmghlqjzfcq.supabase.co" or not key.startswith("sb_publishable_"):
    raise SystemExit("SECURITY FAIL: wrong test Supabase configuration")
js = (STAGE / "secure-app.js").read_text(encoding="utf8")
if len(js) < 1000:
    raise SystemExit("SECURITY FAIL: staging client missing")
config = "export const SUPABASE_URL = " + json.dumps(url) + ";\n"
config += "export const SUPABASE_PUBLISHABLE_KEY = " + json.dumps(key) + ";\n"
for name, payload in (("index.html", html), ("secure-app.js", js), ("config.js", config)):
    for forbidden in ("sb_secret_", "SUPABASE_SERVICE_ROLE_KEY", "deck.js", "window.DECK=", "__DECK_DATA__", "function eModel(", "function fsrs("):
        if forbidden in payload:
            raise SystemExit("SECURITY FAIL: forbidden frontend material " + name)
OUTPUT.mkdir(parents=True, exist_ok=True)
if {p.name for p in OUTPUT.iterdir()} - {"index.html", "secure-app.js", "config.js"}:
    raise SystemExit("SECURITY FAIL: unknown output files")
(OUTPUT / "index.html").write_text(html, encoding="utf8")
(OUTPUT / "secure-app.js").write_text(js, encoding="utf8")
(OUTPUT / "config.js").write_text(config, encoding="utf8")
print("Safe original-style shell created without answer bank or client learning algorithms.")
