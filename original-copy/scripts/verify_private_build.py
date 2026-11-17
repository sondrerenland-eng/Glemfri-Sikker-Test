#!/usr/bin/env python3
"""Only validates exact original Glemfri source in the PRIVATE migration branch.

Never deploy this build. Original's JS includes client-side grading and ECG, and
deck.js contains the full protected question bank. Runs in disposable temp only.
"""
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2] / "original-copy"
SRC = ROOT / "app/assets/src"
PARTS = ["1_head.html", "2_core.js", "2b_ecg.js", "3_views.js", "4_events.js"]
EXPECTED_BLOBS = {
 "1_head.html":"18ae89ea10418fd8bea62ab995e8282213d43b79",
 "2_core.js":"8216e968986bbcf66f9007ce48764c07bc203491",
 "2b_ecg.js":"72d7153936d965ee1530fd03326c5eab8d22051c",
 "3_views.js":"8fa40cd203fe46eac646b990d62591bc408dfdd9",
 "4_events.js":"52b005ef5784174e0f85d28e9998448404fe0fbf",
}
def blobsha(content:bytes)->str:
 return hashlib.sha1(b"blob "+str(len(content)).encode()+b"\0"+content).hexdigest()

for p,expect in EXPECTED_BLOBS.items():
 raw=(SRC/p).read_bytes()
 if blobsha(raw)!=expect: raise SystemExit("Original component modified: "+p)

html="".join((SRC/p).read_text(encoding="utf-8") for p in PARTS)
if html.count('<main class="app" id="app"></main>')!=1:
 raise SystemExit("Original app root not preserved")
for marker in ['id="tabbar"','data-tab="hjem"','data-tab="flervalg"',
               'data-tab="eksamen"','data-tab="fremgang"',
               "--glass:","data-theme=dark","id=\"splash\""]:
 if marker not in html:raise SystemExit("Original layout missing: "+marker)
if not html.endswith("</html>\n"):raise SystemExit("Incomplete original HTML")

with tempfile.TemporaryDirectory(prefix="original-glemfri-reference-") as tmp:
 tmp=pathlib.Path(tmp)
 template=tmp/"original-template.html"
 template.write_text(html,encoding="utf-8")
 out=tmp/"built"
 r=subprocess.run([
  sys.executable,str(ROOT/"app/scripts/build.py"),
  str(ROOT/"innhold/sykdomslaere"),str(template),str(out)
 ],capture_output=True,text=True,timeout=160)
 if r.returncode:
  print(r.stdout[-1500:],r.stderr[-1500:],file=sys.stderr)
  raise SystemExit("Original source failed build validation")
 page=(out/"index.html").read_text(encoding="utf-8")
 deck=(out/"deck.js").read_text(encoding="utf-8")
 if not deck.startswith("window.DECK="):
  raise SystemExit("Original reference deck malformed")
 m=re.fullmatch(r"window\.DECK=(.*);\s*",deck,re.S)
 if not m:raise SystemExit("Original reference deck JSON missing")
 content=json.loads(m.group(1))
 if not all(k in content for k in ("topics","mc","ex","cases")):
  raise SystemExit("Original catalog incomplete")
 print("Original reference counts:",len(content["mc"]),len(content["ex"]),len(content["cases"]))
 if len(content["mc"])<100 or len(content["ex"])<10:
  raise SystemExit("Original source unexpectedly empty")
 if 'id="tabbar"' not in page:raise SystemExit("Original tabbar changed in build")
 scripts=re.findall(r"<script>(.*?)</script>",page,re.S)
 if not scripts:raise SystemExit("Original JS was not generated")
 js=scripts[-1]
 check=subprocess.run(["node","--check","-"],input=js,text=True,capture_output=True)
 if check.returncode:
  print(check.stderr[-1800:],file=sys.stderr)
  raise SystemExit("Original JS syntax failed")
 print("Original source and design verified exactly.")
 print("Original reference deck counts (never published):",
  len(content["mc"]),len(content["ex"]),len(content["cases"]))
 print("HTML/CSS and browser JS verified. Build artifacts destroyed after test.")
