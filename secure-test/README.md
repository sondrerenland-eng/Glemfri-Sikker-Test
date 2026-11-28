# Development setup

This source snapshot intentionally contains no proprietary course dataset. Use a new isolated Supabase project. Never connect this example to an existing Glemfri deployment.

## Backend

Review the SQL files in the following order and test them in an isolated environment before use:

1. secure_learning.sql
2. secure_origin.sql
3. secure_progress.sql
4. secure_written.sql
5. secure_cases.sql
6. secure_case_runs.sql
7. secure_bulk_extraction_guard.sql
8. secure_single_active_session.sql
9. secure_exposure_lifetime_limit.sql
10. secure_nickname_admin.sql

Configure secure_config.allowed_origin to the exact origin of your own site and secure_config.nickname_domain to a dedicated domain you control. Ensure both are configured before signup. All new accounts start pending. An operator must verify and promote the owner manually by user UUID in secure_access, using a privileged database connection. Review authentication and email-confirmation settings for your deployment; do not weaken settings on an existing project. Deploy glemfri-training with JWT verification enabled and server-only secrets configured in the new project. Never publish service-role keys.

Populate your own licensed educational datasets using the schema; no source material or user records are provided. The synthetic ECG generator is a technical example, not a clinically validated diagnostic tool.

## Frontend

Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and NICK_DOMAIN in your local environment, then run:

```sh
python3 secure-test/scripts/build_site.py
```

Serve only secure-test/dist. No deployment configuration or live credentials are provided.

## Verification

Run node secure-test/scripts/test_ecg_png.mjs from the repository root with Node.js 22+. Test signup, authorization, quotas, case state, and all database migrations against your isolated project before any deployment. No end-to-end test is claimed for this snapshot.
