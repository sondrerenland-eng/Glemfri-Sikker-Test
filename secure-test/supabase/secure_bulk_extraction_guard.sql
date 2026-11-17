-- Applied ONLY to the isolated Glemfri Sikker Test Supabase project.
-- Atomic per-account accounting of distinct items shown per UTC calendar day.
create table if not exists public.secure_content_exposures(
 user_id uuid not null references auth.users(id) on delete cascade,
 content_key text not null check(length(content_key) between 1 and 200),
 shown_on date not null default (now() at time zone 'UTC')::date,
 created_at timestamptz not null default now(),
 primary key(user_id,shown_on,content_key)
);
create index if not exists secure_content_exposure_user_date on public.secure_content_exposures(user_id,shown_on);
alter table public.secure_content_exposures enable row level security;
revoke all on public.secure_content_exposures from public,anon,authenticated;
grant all on public.secure_content_exposures to service_role;

alter table public.secure_sessions add column if not exists delivery jsonb not null default '{}'::jsonb;

create or replace function public.secure_claim_exposure(
 p_user uuid,p_content_key text,p_limit integer default 75
) returns boolean
language plpgsql security invoker set search_path = public, pg_temp as $$
declare n integer;
declare d date := (now() at time zone 'UTC')::date;
begin
 if p_user is null or p_content_key is null or length(p_content_key) not between 1 and 200
    or p_limit not between 1 and 200 then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended('secure_exposure:'||p_user::text||':'||d::text,0));
 if exists(select 1 from public.secure_content_exposures
           where user_id=p_user and shown_on=d and content_key=p_content_key) then return true; end if;
 select count(*)::integer into n from public.secure_content_exposures
    where user_id=p_user and shown_on=d;
 if n>=p_limit then return false; end if;
 insert into public.secure_content_exposures(user_id,content_key,shown_on)
 values(p_user,p_content_key,d);
 return true;
end $$;
revoke all on function public.secure_claim_exposure(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.secure_claim_exposure(uuid,text,integer) to service_role;