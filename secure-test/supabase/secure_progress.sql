create table if not exists public.secure_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null,
 content_id text not null,
 stability double precision not null default 0 check (stability between 0 and 3650),
 difficulty double precision not null default 5 check (difficulty between 1 and 10),
 due_at timestamptz not null default now(),
 last_seen timestamptz,
 correct_count integer not null default 0 check (correct_count>=0),
 wrong_count integer not null default 0 check (wrong_count>=0),
 primary key(user_id,kind,content_id)
);
create index if not exists secure_progress_due_idx on public.secure_progress(user_id,kind,due_at);
alter table public.secure_progress enable row level security;
revoke all on table public.secure_progress from public,anon,authenticated;
grant all on table public.secure_progress to service_role;
