-- Glemfri Sykdomslære: isolert sikker testdatabase.
-- Kjør KUN i et nytt Supabase-prosjekt, aldri i produksjon.
create table if not exists public.secure_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  approved_until timestamptz not null,
  revoked boolean not null default false
);
create table if not exists public.secure_questions (
  id text primary key,
  kind text not null check (kind in ('mc','drill-normal','drill-farma')),
  topic text not null,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options) between 3 and 7),
  correct_code text not null default '0',
  explanation text not null,
  created_at timestamptz not null default now()
);
create index if not exists secure_questions_kind_idx on public.secure_questions(kind, topic);
create table if not exists public.secure_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text references public.secure_questions(id) on delete set null,
  kind text not null,
  answer_code text not null,
  chosen_codes jsonb not null,
  explanation text not null,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  selected_code text
);
create index if not exists secure_sessions_user_idx on public.secure_sessions(user_id,created_at desc);
create table if not exists public.secure_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  action text not null,
  calls integer not null default 0,
  primary key(user_id,bucket,action)
);
alter table public.secure_access enable row level security;
alter table public.secure_questions enable row level security;
alter table public.secure_sessions enable row level security;
alter table public.secure_usage enable row level security;
-- Ingen klientpolicy: kun den autentiserte Edge Function med egen service-nøkkel.
revoke all on public.secure_access,public.secure_questions,public.secure_sessions,public.secure_usage from anon,authenticated;
grant all on public.secure_access,public.secure_questions,public.secure_sessions,public.secure_usage to service_role;

-- Atomisk kvoteuttak. Krever service_role; en klient kan ikke kalle RPC-en.
create or replace function public.secure_claim_quota(
  p_user uuid,p_bucket text,p_action text,p_limit integer
) returns boolean
language plpgsql security invoker set search_path = public, pg_temp as $$
declare n integer;
begin
  if p_user is null or length(p_bucket)>40 or length(p_action)>40 or p_limit<1 or p_limit>2000 then
    return false;
  end if;
  insert into public.secure_usage(user_id,bucket,action,calls)
  values (p_user,p_bucket,p_action,1)
  on conflict(user_id,bucket,action) do update
  set calls=public.secure_usage.calls+1
  where public.secure_usage.calls < p_limit
  returning calls into n;
  return n is not null;
end $$;
revoke all on function public.secure_claim_quota(uuid,text,text,integer) from PUBLIC,anon,authenticated;
grant execute on function public.secure_claim_quota(uuid,text,text,integer) to service_role;

-- Intet innhold er tilgjengelig uten forhåndsgodkjent bruker.
-- Admin legger til testere manuelt i denne isolerte databasen:
-- insert into public.secure_access(user_id,approved_until)
-- values ('AUTENTISERT-BRUKER-UUID', now()+interval '30 days');
