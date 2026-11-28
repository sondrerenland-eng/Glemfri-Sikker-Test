-- Server-only website origin, already applied to isolated test project.
create table if not exists public.secure_config(key text primary key,value text not null);
alter table public.secure_config enable row level security;
revoke all on table public.secure_config from PUBLIC,anon,authenticated;
grant all on table public.secure_config to service_role;
insert into public.secure_config(key,value) values('allowed_origin','') on conflict do nothing;
-- Set only once your isolated Netlify site exists:
-- update public.secure_config set value='https://YOUR-SEPARATE-SITE.netlify.app' where key='allowed_origin';

insert into public.secure_config(key,value) values('nickname_domain','') on conflict do nothing;
