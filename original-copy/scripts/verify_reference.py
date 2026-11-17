#!/usr/bin/env python3
"""Build a PRIVATE reference from the untouched original Glemfri source.
This is a source-fidelity test, NEVER a public Netlify build.
The generated test deck is removed automatically and never uploaded as an artifact.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import tempfile

copy = Path(__file__).resolve().parents[1]
repo = copy.parent
files = (
    "app/assets/src/1_head.html",
    "app/assets/src/2_core.js",
    "app/assets/src/2b_ecg.js",
    "app/assets/src/3_views.js",
    "app/assets/src/4_events.js",
)
original_blob_sha = {
    "app/assets/src/1_head.html": "18ae89ea10418fd8bea62ab995e8282213d43b79",
    "app/assets/src/2_core.js": "8216e968986bbcf66f9007ce48764c07bc203491",
    "app/assets/src/2b_ecg.js": "72d7153936d965ee1530fd03326c5eab8d22051c",
    "app/assets/src/3_views.js": "8fa40cd203fe46eac646b990d62591bc408dfdd9",
    "app/assets/src/4_events.js": "52b005ef5784174e0f85d28e9998448404fe0fbf",
}
def blob_sha(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()

chunks = []
for path in files:
    data = (copy / path).read_bytes()
    actual = blob_sha(data)
    assert actual == original_blob_sha[path], f"Original source changed: {path}"
    chunks.append(data)

# Block accidental publication of original question banks, algorithm code or
# sensitive server config through the existing Netlify build pipeline.
netlify = (repo / "netlify.toml").read_text(encoding="utf-8")
assert 'publish = "secure-test/dist"' in netlify
assert "original-copy/" not in netlify
assert not (copy / "app/web/config.json").exists(), "Never clone original Supabase connection"
assert (repo / "secure-test/scripts/build_site.py").exists()

with tempfile.TemporaryDirectory(prefix="glemfri-original-reference-") as tmp:
    tmp_path = Path(tmp)
    template = tmp_path / "original-template.html"
    template.write_bytes(b"\n".join(chunks))
    output = tmp_path / "private-built-original"
    subprocess.run([
        sys.executable, str(copy / "app/scripts/build.py"),
        str(copy / "innhold/sykdomslaere"),
        str(template),
        str(output),
    ], check=True)
    page = (output / "index.html").read_text(encoding="utf-8")
    deck_js = (output / "deck.js").read_text(encoding="utf-8")
    assert deck_js.startswith("window.DECK=") and deck_js.rstrip().endswith(";")
    deck = json.loads(deck_js[len("window.DECK="):].rstrip().removesuffix(";"))
    expected_tabs = ("Hjem", "Flervalg", "Eksamen", "Fremgang")
    assert all(name in page for name in expected_tabs)
    assert all(x in page for x in (
        'id="tabbar"', 'id="sheetroot"', 'id="splash"',
        'id="app"', '--glass', '--brand', 'data-view=quiz',
    ))
    assert len(deck.get("mc", [])) >= 800, "Original MC content unexpectedly missing"
    assert len(deck.get("ex", [])) >= 80, "Original free-text content missing"
    assert len(deck.get("cases", [])) >= 12, "Original case content missing"
    print("Exact source fidelity:", len(files), "original JS/HTML/CSS chunks")
    print("Original layout/navigation: PASS")
    print("Original learning content count:", len(deck["mc"]), "MC,",
          len(deck["ex"]), "written,", len(deck["cases"]), "cases")
    print("Reference generated in temporary private workspace only.")
    print("SECURITY: NOT a publishable build. No original JS/question bank deployed.")
