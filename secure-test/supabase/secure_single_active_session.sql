-- Applied ONLY to the isolated Glemfri Sikker Test Supabase project.
alter table public.secure_sessions add column if not exists abandoned_at timestamptz;
create unique index if not exists secure_one_active_question_per_mode
 on public.secure_sessions(user_id,kind)
 where answered_at is null and abandoned_at is null;
alter table public.secure_case_runs
 add column if not exists abandoned_at timestamptz,
 add column if not exists finished_at timestamptz;
create unique index if not exists secure_one_active_case_per_user
 on public.secure_case_runs(user_id)
 where abandoned_at is null and finished_at is null;