-- Glemfri: testbrukere med sluttdato, låst innhold, fremgang og rapporter.
-- Lim inn hele filen i Supabase → SQL Editor → New query, og trykk Run. Filen kan kjøres flere ganger.
-- Den første brukeren som registrerer seg i appen, blir admin. Registrer deg selv før du sender lenken til noen.

-- ---------- tabeller ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.testere (
  id uuid primary key references auth.users (id) on delete cascade,
  epost text,
  navn text,
  opprettet timestamptz not null default now(),
  utloper timestamptz,          -- tom = venter på godkjenning, i fortiden = utløpt
  notat text
);

create table if not exists public.rapporter (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  opprettet timestamptz not null default now(),
  type text,
  tekst text,
  kontekst jsonb,
  behandlet boolean not null default false
);

create table if not exists public.fremgang (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  oppdatert timestamptz not null default now()
);

alter table public.admins enable row level security;
alter table public.testere enable row level security;
alter table public.rapporter enable row level security;
alter table public.fremgang enable row level security;

-- ---------- hjelpefunksjoner ----------
create or replace function public.er_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.er_aktiv() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.testere where id = auth.uid() and utloper > now());
$$;

revoke all on function public.er_admin() from public;
revoke all on function public.er_aktiv() from public;
grant execute on function public.er_admin() to authenticated;
grant execute on function public.er_aktiv() to authenticated;

-- Ny bruker → rad i testere (venter på godkjenning). Den aller første brukeren blir admin.
create or replace function public.ny_bruker() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.testere (id, epost, navn)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'navn', ''), 60))
  on conflict (id) do nothing;
  if not exists (select 1 from public.admins) then
    insert into public.admins (user_id) values (new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists ny_bruker on auth.users;
create trigger ny_bruker after insert on auth.users
  for each row execute function public.ny_bruker();

-- ---------- tilgangsregler ----------
-- admins: hver bruker kan bare se om de selv er admin. Ingen kan legge til admin fra appen.
drop policy if exists "se egen admin" on public.admins;
create policy "se egen admin" on public.admins for select to authenticated
  using (user_id = auth.uid());

-- testere: egen rad, eller alle for admin. Bare admin kan godkjenne, forlenge og avslutte.
drop policy if exists "se testere" on public.testere;
create policy "se testere" on public.testere for select to authenticated
  using (id = auth.uid() or public.er_admin());
drop policy if exists "admin endrer testere" on public.testere;
create policy "admin endrer testere" on public.testere for update to authenticated
  using (public.er_admin()) with check (public.er_admin());
drop policy if exists "admin sletter testere" on public.testere;
create policy "admin sletter testere" on public.testere for delete to authenticated
  using (public.er_admin());

-- rapporter: aktive testere sender, bare admin leser og endrer.
drop policy if exists "aktive sender rapporter" on public.rapporter;
create policy "aktive sender rapporter" on public.rapporter for insert to authenticated
  with check (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()));
drop policy if exists "admin leser rapporter" on public.rapporter;
create policy "admin leser rapporter" on public.rapporter for select to authenticated
  using (public.er_admin());
drop policy if exists "admin endrer rapporter" on public.rapporter;
create policy "admin endrer rapporter" on public.rapporter for update to authenticated
  using (public.er_admin()) with check (public.er_admin());
drop policy if exists "admin sletter rapporter" on public.rapporter;
create policy "admin sletter rapporter" on public.rapporter for delete to authenticated
  using (public.er_admin());

-- fremgang: hver bruker sin egen, mens tilgangen varer. Admin kan lese alle (for aktivitet i adminpanelet).
drop policy if exists "les fremgang" on public.fremgang;
create policy "les fremgang" on public.fremgang for select to authenticated
  using (user_id = auth.uid() or public.er_admin());
drop policy if exists "ny fremgang" on public.fremgang;
create policy "ny fremgang" on public.fremgang for insert to authenticated
  with check (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()));
drop policy if exists "endre fremgang" on public.fremgang;
create policy "endre fremgang" on public.fremgang for update to authenticated
  using (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()))
  with check (user_id = auth.uid());

-- ---------- låst innhold (spørsmålene) ----------
insert into storage.buckets (id, name, public)
values ('innhold', 'innhold', false)
on conflict (id) do update set public = false;

drop policy if exists "godkjente leser innhold" on storage.objects;
create policy "godkjente leser innhold" on storage.objects for select to authenticated
  using (bucket_id = 'innhold' and (public.er_aktiv() or public.er_admin()));
drop policy if exists "admin laster opp innhold" on storage.objects;
create policy "admin laster opp innhold" on storage.objects for insert to authenticated
  with check (bucket_id = 'innhold' and public.er_admin());
drop policy if exists "admin oppdaterer innhold" on storage.objects;
create policy "admin oppdaterer innhold" on storage.objects for update to authenticated
  using (bucket_id = 'innhold' and public.er_admin())
  with check (bucket_id = 'innhold' and public.er_admin());
drop policy if exists "admin sletter innhold" on storage.objects;
create policy "admin sletter innhold" on storage.objects for delete to authenticated
  using (bucket_id = 'innhold' and public.er_admin());

-- ---------- rapporter som kan spores, bruksanalyse og spørreundersøkelse ----------
-- Rapportstatus: ny → skal (skal rettes) → lansert (rettet i en versjon), eller avvist (ikke en feil). svar = kort svar til testeren.
alter table public.rapporter add column if not exists status text not null default 'ny';
alter table public.rapporter add column if not exists versjon text;
alter table public.rapporter add column if not exists svar text;
alter table public.rapporter add column if not exists oppdatert timestamptz;
drop policy if exists "se egne rapporter" on public.rapporter;
create policy "se egne rapporter" on public.rapporter for select to authenticated
  using (user_id = auth.uid());

-- Når testeren ble godkjent (brukes til å vise spørreundersøkelsen etter to uker).
alter table public.testere add column if not exists godkjent timestamptz;

-- Bruk: økter, tid, hvilke funksjoner som brukes og tekniske feil. Ikke hva testerne svarer.
create table if not exists public.hendelser (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  tid timestamptz not null default now(),
  okt text,
  type text not null,
  data jsonb
);
create index if not exists hendelser_tid on public.hendelser (tid);
alter table public.hendelser enable row level security;
drop policy if exists "aktive logger bruk" on public.hendelser;
create policy "aktive logger bruk" on public.hendelser for insert to authenticated
  with check (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()));
drop policy if exists "admin leser bruk" on public.hendelser;
create policy "admin leser bruk" on public.hendelser for select to authenticated
  using (public.er_admin());
drop policy if exists "admin sletter bruk" on public.hendelser;
create policy "admin sletter bruk" on public.hendelser for delete to authenticated
  using (public.er_admin());

-- Spørreundersøkelsen: ett svar per tester og versjon.
create table if not exists public.undersokelse (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  versjon text not null default 'v2',
  tid timestamptz not null default now(),
  svar jsonb not null,
  primary key (user_id, versjon)
);
alter table public.undersokelse enable row level security;
drop policy if exists "svar på undersøkelsen" on public.undersokelse;
create policy "svar på undersøkelsen" on public.undersokelse for insert to authenticated
  with check (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()));
drop policy if exists "endre eget svar" on public.undersokelse;
create policy "endre eget svar" on public.undersokelse for update to authenticated
  using (user_id = auth.uid() and (public.er_aktiv() or public.er_admin()))
  with check (user_id = auth.uid());
drop policy if exists "se svar" on public.undersokelse;
create policy "se svar" on public.undersokelse for select to authenticated
  using (user_id = auth.uid() or public.er_admin());

-- Innstillinger som admin styrer fra appen (for eksempel når undersøkelsen vises). Ingen hemmeligheter her.
create table if not exists public.innstillinger (
  nokkel text primary key,
  verdi text
);
alter table public.innstillinger enable row level security;
drop policy if exists "alle leser innstillinger" on public.innstillinger;
create policy "alle leser innstillinger" on public.innstillinger for select to authenticated
  using (true);
drop policy if exists "admin endrer innstillinger" on public.innstillinger;
create policy "admin endrer innstillinger" on public.innstillinger for all to authenticated
  using (public.er_admin()) with check (public.er_admin());
insert into public.innstillinger (nokkel, verdi) values
  ('undersokelse', 'på'), ('undersokelse_dato', '2026-11-30'), ('undersokelse_dager', '5')
on conflict (nokkel) do nothing;

-- ---------- varsler på telefonen (påminnelser) ----------
-- Testere som slår på «Daglig påminnelse» i appen, får et varsel på låseskjermen de dagene de ikke har øvd.
-- Funksjonen paminnelser (Edge Function) sender varslene. Databasen sjekker hvert 5. minutt om noe skal sendes,
-- og kaller funksjonen bare da. Nøklene til varslene lages av funksjonen og ligger i skjemaet privat, som appen ikke når.
create schema if not exists privat;
revoke all on schema privat from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on schema privat from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'revoke all on schema privat from authenticated'; end if;
end $$;
create table if not exists privat.nokler (
  navn text primary key,
  verdi text,
  oppdatert timestamptz not null default now()
);

create table if not exists public.varsler (
  endepunkt text primary key,          -- adressen telefonen fikk av Apple, Google eller Mozilla
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  daglig boolean not null default true,
  klokke text not null default '19:30',
  tidssone text not null default 'Europe/Oslo',
  opprinnelse text,                    -- appens adresse, brukes som kontakt i varselet
  app text,
  enhet text,
  opprettet timestamptz not null default now(),
  oppdatert timestamptz not null default now(),
  sist_daglig date,
  sist_undersokelse date,
  ant_undersokelse int not null default 0,
  test boolean not null default false,
  sist_sendt timestamptz,
  feil text,
  feil_tid timestamptz
);
create index if not exists varsler_bruker on public.varsler (user_id);
alter table public.varsler enable row level security;
drop policy if exists "se egne varsler" on public.varsler;
create policy "se egne varsler" on public.varsler for select to authenticated
  using (user_id = auth.uid() or public.er_admin());
-- Endringer skjer bare gjennom funksjonene under.

-- Offentlig nøkkel som telefonen trenger for å slå på varsler. Tom til funksjonen har kjørt én gang.
create or replace function public.varsel_nokkel() returns text
language sql stable security definer set search_path = public as $$
  select (verdi::jsonb) ->> 'offentlig' from privat.nokler where navn = 'vapid';
$$;

create or replace function public.lagre_varsel(p_endepunkt text, p_p256dh text, p_auth text, p_daglig boolean, p_klokke text,
  p_tidssone text, p_opprinnelse text, p_app text, p_enhet text) returns void
language plpgsql security definer set search_path = public as $$
declare tz text := coalesce(nullif(p_tidssone, ''), 'Europe/Oslo');
begin
  if auth.uid() is null or not (public.er_aktiv() or public.er_admin()) then
    raise exception 'Du har ikke tilgang til å slå på varsler.' using errcode = '42501';
  end if;
  if coalesce(p_endepunkt, '') !~ '^https://' or length(p_endepunkt) > 1000 or coalesce(length(p_p256dh), 0) not between 40 and 200 or coalesce(length(p_auth), 0) not between 10 and 100 then
    raise exception 'Ugyldig varselabonnement.';
  end if;
  if coalesce(p_klokke, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Ugyldig klokkeslett.'; end if;
  if not exists (select 1 from pg_timezone_names where name = tz) then tz := 'Europe/Oslo'; end if;
  insert into public.varsler as v (endepunkt, user_id, p256dh, auth, daglig, klokke, tidssone, opprinnelse, app, enhet)
  values (p_endepunkt, auth.uid(), p_p256dh, p_auth, coalesce(p_daglig, true), p_klokke, tz, left(p_opprinnelse, 300), left(p_app, 60), left(p_enhet, 200))
  on conflict (endepunkt) do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, daglig = excluded.daglig, klokke = excluded.klokke,
    tidssone = excluded.tidssone, opprinnelse = excluded.opprinnelse, app = excluded.app, enhet = excluded.enhet, oppdatert = now(),
    feil = null, feil_tid = null,
    sist_daglig = case when v.user_id = excluded.user_id then v.sist_daglig end,
    sist_undersokelse = case when v.user_id = excluded.user_id then v.sist_undersokelse end,
    ant_undersokelse = case when v.user_id = excluded.user_id then v.ant_undersokelse else 0 end;
end $$;

create or replace function public.slett_varsel(p_endepunkt text) returns void
language sql security definer set search_path = public as $$
  delete from public.varsler where endepunkt = p_endepunkt and user_id = auth.uid();
$$;

-- Testvarsel: merker dine egne enheter. Funksjonen sender til dem når den kalles.
create or replace function public.test_varsel() returns int
language sql security definer set search_path = public as $$
  with u as (update public.varsler set test = true where user_id = auth.uid() returning 1)
  select count(*)::int from u;
$$;

-- Tall for én dag i appens dagslogg: [antall svar, riktige] eller bare et tall.
create or replace function public.dagtall(x jsonb) returns numeric
language sql immutable as $$
  select case when jsonb_typeof(x) = 'array' and jsonb_typeof(x -> 0) = 'number' then (x ->> 0)::numeric
              when jsonb_typeof(x) = 'number' then (x #>> '{}')::numeric else 0 end;
$$;

-- Har brukeren øvd i dag (egen tidssone)? Flervalg i dagsloggen, eller handlinger i appen.
create or replace function public.ovd_i_dag(p_user uuid, p_tz text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.hendelser h
    where h.user_id = p_user and h.type = 'bruk'
      and h.tid >= ((now() at time zone p_tz)::date)::timestamp at time zone p_tz
      and coalesce(h.data -> 'handlinger', '{}'::jsonb) <> '{}'::jsonb
  ) or exists (
    select 1 from public.fremgang f
    where f.user_id = p_user and jsonb_typeof(f.data -> 'days') = 'object'
      and public.dagtall(f.data -> 'days' -> (((now() at time zone p_tz)::date)::text)) > 0
  );
$$;

-- Antall ulike dager brukeren har øvd.
create or replace function public.aktive_dager(p_user uuid, p_tz text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select (h.tid at time zone p_tz)::date as d from public.hendelser h
    where h.user_id = p_user and h.type = 'bruk' and coalesce(h.data -> 'handlinger', '{}'::jsonb) <> '{}'::jsonb
    union
    select e.k::date from public.fremgang f,
      jsonb_each(case when jsonb_typeof(f.data -> 'days') = 'object' then f.data -> 'days' else '{}'::jsonb end) as e(k, v)
    where f.user_id = p_user and e.k ~ '^\d{4}-\d\d-\d\d$' and public.dagtall(e.v) > 0
  ) x;
$$;

-- Hvem skal få varsel nå? test: med en gang. undersokelse: fra påminnelsesdatoen (høyst to ganger, med fire dagers mellomrom),
-- til testere som har øvd nok dager og ikke har svart. daglig: fra valgt klokkeslett og tre timer fram, hvis de ikke har øvd i dag.
create or replace function public.varsler_klare()
returns table (endepunkt text, hva text, prio int)
language sql stable security definer set search_path = public as $$
  with v as (
    select v.*, (now() at time zone v.tidssone) as lokal, (v.klokke)::time as kl
    from public.varsler v
    where exists (select 1 from public.testere t where t.id = v.user_id and t.utloper > now())
       or exists (select 1 from public.admins a where a.user_id = v.user_id)
  ),
  inn as (
    select coalesce((select verdi from public.innstillinger where nokkel = 'undersokelse'), 'på') <> 'av' as paa,
      (select case when verdi ~ '^\d{4}-\d\d-\d\d$' then verdi::date end from public.innstillinger where nokkel = 'undersokelse_dato') as dato,
      coalesce((select case when verdi ~ '^\d{1,3}$' then verdi::int end from public.innstillinger where nokkel = 'undersokelse_dager'), 5) as dager
  )
  select v.endepunkt, 'test', 1 from v where v.test
  union all
  select v.endepunkt, 'undersokelse', 2 from v, inn
  where v.daglig and inn.paa and inn.dato is not null and v.lokal::date >= inn.dato
    and v.lokal >= v.lokal::date + v.kl and v.lokal < v.lokal::date + v.kl + interval '3 hours'
    and v.ant_undersokelse < 2 and (v.sist_undersokelse is null or v.lokal::date >= v.sist_undersokelse + 4)
    and (v.feil_tid is null or v.feil_tid < now() - interval '30 minutes')
    and not exists (select 1 from public.admins a where a.user_id = v.user_id)
    -- versjonen av undersøkelsen som appen bruker nå
    and not exists (select 1 from public.undersokelse u where u.user_id = v.user_id and u.versjon = 'v2')
    and public.aktive_dager(v.user_id, v.tidssone) >= inn.dager
  union all
  select v.endepunkt, 'daglig', 3 from v
  where v.daglig and v.lokal >= v.lokal::date + v.kl and v.lokal < v.lokal::date + v.kl + interval '3 hours'
    and (v.sist_daglig is null or v.sist_daglig < v.lokal::date)
    and (v.feil_tid is null or v.feil_tid < now() - interval '30 minutes')
    and not public.ovd_i_dag(v.user_id, v.tidssone);
$$;

-- Kjøres hvert 5. minutt. Kaller funksjonen bare når noen skal ha varsel.
create or replace function public.kjor_varsler() returns void
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  select verdi into u from privat.nokler where navn = 'funksjon_url';
  if u is null or not exists (select 1 from public.varsler_klare()) then return; end if;
  execute 'select net.http_post(url := $1, body := $2, timeout_milliseconds := 30000)' using u, '{"kilde": "cron"}'::jsonb;
end $$;

-- Admin slår på varsler fra adminpanelet: lagrer adressen til funksjonen og sørger for at sjekken hvert 5. minutt kjører.
create or replace function public.start_varsler(p_url text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ok boolean := false; msg text;
begin
  if not public.er_admin() then raise exception 'Bare admin kan slå på varsler.' using errcode = '42501'; end if;
  if coalesce(p_url, '') !~ '^https://[a-z0-9-]+\.supabase\.co/functions/v1/paminnelser$' then
    raise exception 'Ugyldig adresse til funksjonen: %', p_url;
  end if;
  insert into privat.nokler (navn, verdi) values ('funksjon_url', p_url)
  on conflict (navn) do update set verdi = excluded.verdi, oppdatert = now();
  begin
    execute 'select cron.schedule($1, $2, $3)' using 'glemfri-varsler', '*/5 * * * *', 'select public.kjor_varsler()';
    ok := true;
  exception when others then msg := sqlerrm;
  end;
  return jsonb_build_object('cron', ok, 'feil', msg);
end $$;

create or replace function public.varsel_status() returns jsonb
language plpgsql security definer set search_path = public as $$
declare c boolean := false; r jsonb;
begin
  if not public.er_admin() then raise exception 'Bare admin.' using errcode = '42501'; end if;
  begin
    execute 'select exists (select 1 from cron.job where jobname = ''glemfri-varsler'' and active)' into c;
  exception when others then c := false;
  end;
  select jsonb_build_object(
    'url', (select verdi from privat.nokler where navn = 'funksjon_url'),
    'nokkel', exists (select 1 from privat.nokler where navn = 'vapid'),
    'cron', c,
    'sist', (select verdi::jsonb from privat.nokler where navn = 'sist_kjort'),
    'enheter', (select count(*) from public.varsler),
    'personer', (select count(distinct user_id) from public.varsler where daglig),
    'feil', (select coalesce(jsonb_agg(jsonb_build_object('enhet', f.enhet, 'feil', f.feil, 'tid', f.feil_tid)), '[]'::jsonb)
             from (select enhet, feil, feil_tid from public.varsler where feil is not null order by feil_tid desc limit 5) f)
  ) into r;
  return r;
end $$;

revoke all on function public.varsel_nokkel() from public;
revoke all on function public.lagre_varsel(text, text, text, boolean, text, text, text, text, text) from public;
revoke all on function public.slett_varsel(text) from public;
revoke all on function public.test_varsel() from public;
revoke all on function public.start_varsler(text) from public;
revoke all on function public.varsel_status() from public;
revoke all on function public.ovd_i_dag(uuid, text) from public;
revoke all on function public.aktive_dager(uuid, text) from public;
revoke all on function public.varsler_klare() from public;
revoke all on function public.kjor_varsler() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.varsel_nokkel(), public.lagre_varsel(text, text, text, boolean, text, text, text, text, text), public.slett_varsel(text), public.test_varsel(), public.start_varsler(text), public.varsel_status(), public.ovd_i_dag(uuid, text), public.aktive_dager(uuid, text), public.varsler_klare(), public.kjor_varsler() from anon';
  end if;
end $$;
grant execute on function public.varsel_nokkel() to authenticated;
grant execute on function public.lagre_varsel(text, text, text, boolean, text, text, text, text, text) to authenticated;
grant execute on function public.slett_varsel(text) to authenticated;
grant execute on function public.test_varsel() to authenticated;
grant execute on function public.start_varsler(text) to authenticated;
grant execute on function public.varsel_status() to authenticated;

-- Slå på tilleggene for tidsplan (pg_cron) og nettkall (pg_net), og planlegg sjekken hvert 5. minutt.
-- Går noe galt her, kan du slå dem på senere fra adminpanelet: Innhold → Varsler → Slå på varsler.
do $$ begin
  begin
    create extension if not exists pg_net with schema extensions;
  exception when others then
    begin create extension if not exists pg_net; exception when others then raise notice 'pg_net: %', sqlerrm; end;
  end;
  begin
    create extension if not exists pg_cron;
    execute 'select cron.schedule($1, $2, $3)' using 'glemfri-varsler', '*/5 * * * *', 'select public.kjor_varsler()';
  exception when others then raise notice 'pg_cron: %', sqlerrm;
  end;
end $$;
