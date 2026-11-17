# Netlify publication checklist

Use only the private repository **sondrerenland-eng/Glemfri-Sikker-Test**.

1. Netlify → Add new project → Import GitHub → `Glemfri-Sikker-Test` → deploy from branch `main`.
2. Base directory: empty (repository root).
3. Build command: `python3 secure-test/scripts/build_site.py`.
4. Publish directory: `secure-test/dist`.
5. Set environment variables in this **new Netlify site only**:
   - `SUPABASE_URL`: `https://xeljauaqczmghlqjzfcq.supabase.co`
   - `SUPABASE_PUBLISHABLE_KEY`: the **public** `sb_publishable_…` key from this new Supabase project.
6. The build script rejects any other Supabase project URL and any server secret key.
7. After deployment, find the new HTTPS Netlify URL. Set `secure_config.allowed_origin` in the **new Supabase project** to that exact origin, and **only then** approve specific test accounts in `secure_access`.
8. Test sign-in, unavailable access, expired access, 429 throttling, server grading, EKG, fritekst and pasientkasus before inviting external users.

**External testers:** Provide the new Netlify website link and a personal test account only. Do not invite them to the Netlify team, GitHub repository or Supabase dashboard.

**Original app:** Never change the original repo branch `main`, original Netlify site, or original Supabase project. No direct integration with production is allowed.

Security limitation: any user can inspect the frontend and the individual content shown to their browser. The full bank, answer keys, original EKG model and scheduling algorithms must remain server-side.
