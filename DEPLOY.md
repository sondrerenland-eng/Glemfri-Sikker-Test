# Netlify publication checklist

Use only the private repository **sondrerenland-eng/Glemfri-Sikker-Test**.

1. Netlify → Add new project → Import GitHub → `Glemfri-Sikker-Test` → deploy from branch `main`.
2. Base directory: empty (repository root).
3. Build command: `python3 secure-test/scripts/build_site.py`.
4. Publish directory: `secure-test/dist`.
5. `SUPABASE_URL` and the **public** `SUPABASE_PUBLISHABLE_KEY` are already set in this repository's `netlify.toml`, so no Netlify environment setup is required. Do not add any secret/service-role keys.
6. The build script rejects any other Supabase project URL and any server secret key.
7. Separate Netlify URL is already set in the test project's private `secure_config.allowed_origin`. Keep it separate from production.
8. In the **test project's** Supabase Auth → Providers → Email, disable **Confirm email** before using fictitious nickname addresses. No real tester email is required.
9. First tester who registers from this site becomes admin automatically. This is intentional parity with original Glemfri; the first account must be the owner, so **do not share the public URL until after the owner has registered**.
10. All later users start pending and can be approved for 7, 14, 21, 30 or 60 days inside the app. No public access to protected content exists before approval.
11. Test nickname registration, sole-first-admin, pending approval, expired access, 429 throttling, server grading, EKG, fritekst and pasientkasus before inviting external users.

**External testers:** Provide the new Netlify website link and a personal test account only. Do not invite them to the Netlify team, GitHub repository or Supabase dashboard.

**Original app:** Never change the original repo branch `main`, original Netlify site, or original Supabase project. No direct integration with production is allowed.

Security limitation: any user can inspect the frontend and the individual content shown to their browser. The full bank, answer keys, original EKG model and scheduling algorithms must remain server-side.
