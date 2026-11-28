create table if not exists public.secure_cases(
 id text primary key, topic text not null, title text not null,
 body jsonb not null, created_at timestamptz not null default now()
);
alter table public.secure_cases enable row level security;
revoke all on public.secure_cases from public,anon,authenticated;
grant all on public.secure_cases to service_role;
