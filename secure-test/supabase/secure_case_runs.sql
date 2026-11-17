
create table if not exists public.secure_case_runs(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 case_id text not null references public.secure_cases(id),
 step_index integer not null default 0 check(step_index>=0),
 answered_at timestamptz,
 selected_answer jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists secure_case_runs_user on public.secure_case_runs(user_id,created_at desc);
alter table public.secure_case_runs enable row level security;
revoke all on public.secure_case_runs from public,anon,authenticated;
grant all on public.secure_case_runs to service_role;
