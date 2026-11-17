#!/usr/bin/env python3
"""Prevent accidental publication of original Glemfri code/content in the test repo."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
allowed = {
    ".github/workflows/security-check.yml", ".github/workflows/drive-backup.yml", ".gitignore", "DEPLOY.md", "README.md", "netlify.toml",
    "secure-test/README.md",
    "secure-test/scripts/build_site.py", "secure-test/scripts/security_audit.py",
    "secure-test/scripts/test_ecg_png.mjs",
    "secure-test/site/index.html", "secure-test/site/app.js", "secure-test/site/style.css",
    "secure-test/supabase/functions/glemfri-training/index.ts",
    "secure-test/supabase/secure_learning.sql",
    "secure-test/supabase/secure_origin.sql",
    "secure-test/supabase/secure_progress.sql",
    "secure-test/supabase/secure_written.sql",
    "secure-test/supabase/secure_cases.sql",
    "secure-test/supabase/secure_case_runs.sql",
    "secure-test/supabase/secure_bulk_extraction_guard.sql",
    "secure-test/supabase/secure_single_active_session.sql",
    "secure-test/supabase/secure_exposure_lifetime_limit.sql",
    "secure-test/supabase/secure_nickname_admin.sql",
}
tracked_raw = subprocess.check_output(["git", "ls-files", "-z"], cwd=root)
tracked = {s.decode("utf-8") for s in tracked_raw.split(b"\0") if s}
errors = []
for path in sorted(tracked - allowed):
    errors.append("Unexpected tracked file: " + path)
for path in sorted(allowed - tracked):
    errors.append("Missing expected file: " + path)

public = ["secure-test/site/index.html", "secure-test/site/app.js",
          "secure-test/site/style.css", "netlify.toml"]
for filename in public:
    path = root / filename
    if not path.exists():
        continue
    value = path.read_text(encoding="utf-8")
    for forbidden in ("sb_secret_", "SUPABASE_SERVICE_ROLE_KEY", "service_role",
                      "window.DECK", "deck.json", "deck.js",
                      "function eModel(", "function fsrs(", "const LYN =",
                      "app/assets/src", "app/web/build_web"):
        if forbidden in value:
            errors.append(f"Forbidden client material in {filename}: {forbidden}")

js_path = root / "secure-test/site/app.js"
# The browser must not grade or assemble medical feedback.
if js_path.exists():
    browser = js_path.read_text(encoding="utf-8")
    for bad in ("function eModel(", "function fsrs(", "createElementNS(",
                "modelPoints", "correctOptions", "data.review", "review.rubric"):
        if bad in browser:
            errors.append("Proprietary teaching logic leaked to browser: " + bad)
    if "feedbackText" not in browser or "data:image" not in browser:
        errors.append("Client must show only server-provided feedback and ECG pixels")
if js_path.exists() and "persistSession:false" not in js_path.read_text(encoding="utf-8"):
    errors.append("Secure browser client must not persist auth session to localStorage")
script = root / "secure-test/scripts/build_site.py"
if script.exists():
    content = script.read_text(encoding="utf-8")
    for marker in ("xeljauaqczmghlqjzfcq.supabase.co",
                   "Unexpected files in output", "SECURITY FAIL"):
        if marker not in content:
            errors.append("Missing build safety check: " + marker)
config = root / "netlify.toml"
if config.exists():
    cfg = config.read_text(encoding="utf-8")
    if 'publish = "secure-test/dist"' not in cfg:
        errors.append("Netlify must publish only secure-test/dist")

if errors:
    print("\n".join("FAIL: " + x for x in errors), file=sys.stderr)
    sys.exit(1)
print(f"Security source audit passed: {len(tracked)} reviewed files; no original app assets.")
