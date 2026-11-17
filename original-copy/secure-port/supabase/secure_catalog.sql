-- Only isolated Glemfri Sykdomslære Sikker Test on Hotmail Supabase.
-- Server-only metadata; no question bank, correct answers, EKG model or progress.
create table if not exists public.secure_catalog(
  catalog_key text primary key,
  catalog jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.secure_catalog enable row level security;
revoke all on public.secure_catalog from public,anon,authenticated;
grant all on public.secure_catalog to service_role;
