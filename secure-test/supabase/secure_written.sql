create table if not exists public.secure_written(
 id text primary key, topic text not null, prompt text not null,
 rubric jsonb not null check(jsonb_typeof(rubric)='array' and jsonb_array_length(rubric) between 2 and 30),
 core_points jsonb not null default '[]'::jsonb,
 common_errors jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.secure_written enable row level security;
revoke all on public.secure_written from public,anon,authenticated;
grant all on public.secure_written to service_role;
alter table public.secure_sessions add column if not exists content_ref text;
create index if not exists secure_written_topic_idx on public.secure_written(topic);
