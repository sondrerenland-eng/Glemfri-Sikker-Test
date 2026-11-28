-- Run only in a new, dedicated development database.
-- Original-Glemfri tables and users must never be touched.
-- Nickname sign-up. All accounts start pending; an operator explicitly promotes an owner.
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
 nickname_domain text;
begin
 nick := pg_catalog.lower(pg_catalog.split_part(coalesce(new.email,''),'@',1));
 select value into nickname_domain from public.secure_config where key='nickname_domain';
 if nickname_domain is null or new.email is null or pg_catalog.split_part(new.email,'@',2) <> nickname_domain then
   return new;
 end if;
 if nick !~ '^[a-z0-9][a-z0-9._-]{2,29}$' then raise exception 'Ugyldig kallenavn'; end if;

 navn := pg_catalog.left(pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'navn',nick)),60);
 if navn = '' then navn := nick; end if;
 insert into public.secure_profiles(user_id,username,display_name)
 values(new.id,nick,navn);
 insert into public.secure_access(user_id,approved_until,revoked,is_admin)
 values(new.id,
 'epoch'::timestamptz,
 false,false);
 return new;
end;
$$;
revoke all on function glemfri_internal.register_tester() from public,anon,authenticated;
drop trigger if exists glemfri_secure_tester_created on auth.users;
create trigger glemfri_secure_tester_created
 after insert on auth.users for each row execute function glemfri_internal.register_tester();

-- Configure a dedicated nickname domain before registering. All users start pending.
-- Promote a verified owner manually by UUID in the database; never grant admin automatically.
