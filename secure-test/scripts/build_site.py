#!/usr/bin/env python3
"""Build only the standalone secure demo frontend for Netlify.

Never call the original Glemfri build_web.py for this deployment.
SUPABASE_URL=https://PROJECT.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  python3 secure-test/scripts/build_site.py
Generated: secure-test/dist/ (upload THIS directory only).
"""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
import shutil
import re

branch = os.environ.get("BRANCH", "")
if branch and branch not in ("main", "public-ready"):
    raise SystemExit("SECURITY FAIL: this standalone secure-test repository must deploy from its main branch")
root = Path(__file__).resolve().parent.parent
src = root / "site"
dst = root / "dist"
url = os.environ.get("SUPABASE_URL", "").rstrip("/")
key = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
domain = os.environ.get("NICK_DOMAIN", "").strip().lower()
if not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", domain):
    raise SystemExit("Set NICK_DOMAIN to a dedicated domain you control")
parsed = urlparse(url)
if parsed.scheme != "https" or not re.fullmatch(r"[a-z0-9-]+\.supabase\.co", parsed.netloc) or parsed.path or parsed.query or parsed.fragment:
    raise SystemExit("Only a project-specific HTTPS Supabase URL is permitted")
if not key.startswith("sb_publishable_"):
    raise SystemExit("Expected a public sb_publishable_ key, never a server secret")
dst.mkdir(parents=True, exist_ok=True)
for filename in ("index.html", "app.js", "style.css"):
    shutil.copyfile(src / filename, dst / filename)
(dst / "config.js").write_text(
    "export const SUPABASE_URL=" + json.dumps(url) + ";\n"
    + "export const SUPABASE_PUBLISHABLE_KEY=" + json.dumps(key) + ";\n"
    + "export const NICK_DOMAIN=" + json.dumps(domain) + ";\n",
    encoding="utf-8",
)
csp = (
    "default-src 'none'; "
    "script-src 'self' https://esm.sh; "
    "style-src 'self'; "
    "img-src 'self' data:; "
    "connect-src 'self' https://" + parsed.netloc + " https://esm.sh; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)
(dst / "_headers").write_text(
    "/*\n  Cache-Control: no-store\n"
    "  Referrer-Policy: no-referrer\n"
    "  X-Robots-Tag: noindex, nofollow, noarchive\n"
    "  Cross-Origin-Opener-Policy: same-origin\n"
    "  Cross-Origin-Resource-Policy: same-origin\n"
    "  X-Content-Type-Options: nosniff\n"
    "  X-Frame-Options: DENY\n"
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()\n"
    "  Content-Security-Policy: " + csp + "\n",
    encoding="utf-8",
)
allow = {"index.html", "app.js", "style.css", "config.js", "_headers"}
files = {p.name for p in dst.iterdir() if p.is_file()}
if files != allow or any(p.is_dir() for p in dst.iterdir()):
    raise SystemExit("Unexpected files in output – remove dist and build again")
combined = "\n".join((dst / name).read_text(encoding="utf-8") for name in allow)
for forbidden in ("service_role", "sb_secret_", "deck.json", "window.DECK", "function eModel(", "function fsrs(",
                  "const RH = [", "const LYN = {"):
    if forbidden in combined:
        raise SystemExit("SECURITY FAIL: public build contains forbidden material: " + forbidden)
print("Prepared", dst)
print("Files:", ", ".join(sorted(allow)))
print("Server must allow exactly the Netlify site's origin via APP_ORIGIN.")
