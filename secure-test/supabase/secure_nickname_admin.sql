-- Dedicated Glemfri-Sikker-Test Supabase project only: xeljauaqczmghlqjzfcq
-- Original-Glemfri tables and users must never be touched.
-- Same user workflow as original: nickname + password; first signup becomes admin.
alter table public.secure_access add column if not exists is_admin boolean not null default false;

create table if not exists public.secure_profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique
  check(username=lower(username) and username ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
 display_name text not null check(length(display_name) between 1 and 60),
 created_at timestamptz not null default now()
);
alter table public.secure_profiles enable row level security;
revoke all on public.secure_profiles from public,anon,authenticated;
grant all on public.secure_profiles to service_role;

create table if not exists public.secure_reports(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 updated_at timestamptz,
 type text not null default 'annet'
  check(type in ('feil','faglig','forslag','annet')),
 text_body text not null check(length(text_body) between 5 and 2000),
 context jsonb not null default '{}'::jsonb,
 status text not null default 'ny'
  check(status in ('ny','skal','lansert','avvist')),
 reply text check(length(reply)<=500)
);
alter table public.secure_reports enable row level security;
revoke all on public.secure_reports from public,anon,authenticated;
grant all on public.secure_reports to service_role;
create index if not exists secure_reports_recent on public.secure_reports(created_at desc);

create table if not exists public.secure_surveys(
 user_id uuid primary key references auth.users(id) on delete cascade,
 submitted_at timestamptz not null default now(),
 score integer not null check(score between 0 and 10),
 liked text not null default '' check(length(liked)<=1000),
 improvements text not null default '' check(length(improvements)<=1000)
);
alter table public.secure_surveys enable row level security;
revoke all on public.secure_surveys from public,anon,authenticated;
grant all on public.secure_surveys to service_role;

create schema if not exists glemfri_internal;
revoke all on schema glemfri_internal from public,anon,authenticated;
create or replace function glemfri_internal.register_tester()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
 nick text;
 navn text;
 first_tester boolean;
begin
 nick := pg_catalog.lower(pg_catalog.split_part(pg_catalog.coalesce(new.email,''),'@',1));
 if new.email is null or pg_catalog.split_part(new.email,'@',2) <> 'monumental-babka-239925.netlify.app' then
   return new;
 end if;
 if nick !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then raise exception 'Ugyldig kallenavn'; end if;
 perform pg_catalog.pg_advisory_xact_lock(771119,2602);
 select not exists(select 1 from public.secure_profiles) into first_tester;
 navn := pg_catalog.left(pg_catalog.btrim(pg_catalog.coalesce(new.raw_user_meta_data ->> 'navn',nick)),60);
 if navn = '' then navn := nick; end if;
 insert into public.secure_profiles(user_id,username,display_name)
 values(new.id,nick,navn);
 insert into public.secure_access(user_id,approved_until,revoked,is_admin)
 values(new.id,
 case when first_tester then now()+interval '10 years' else 'epoch'::timestamptz end,
 false,first_tester);
 return new;
end;
$$;
revoke all on function glemfri_internal.register_tester() from public,anon,authenticated;
drop trigger if exists glemfri_secure_tester_created on auth.users;
create trigger glemfri_secure_tester_created
 after insert on auth.users for each row execute function glemfri_internal.register_tester();

-- Important: public sign-up must not be shared until the owner has registered!
-- Set Supabase Auth > Providers > Email > Confirm email OFF for fictitious nickname emails.
-- After the first owner has registered, later nicknames start pending admin approval.
