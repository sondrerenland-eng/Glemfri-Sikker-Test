# Glemfri Sykdomslære – sikker testversjon

Separat privat repository. Kun denne utgaven skal brukes til Netlify-test. Original-Glemfri ligger i et annet repository og må ikke kobles til denne siden.

## Tilgang og oppsett

- Eksterne testere får kun appens Netlify-URL og egne testkontoer.
- Ingen tester skal ha GitHub-, Netlify-team- eller Supabase-dashboard-tilgang.
- Netlify publiserer bare `secure-test/dist`, generert av `python3 secure-test/scripts/build_site.py`.
- `SUPABASE_URL` og `SUPABASE_PUBLISHABLE_KEY` må komme fra **Glemfri Sykdomslære Sikker Test** (Supabase-prosjekt `xeljauaqczmghlqjzfcq`).
- Hemmelige servernøkler skal aldri legges i GitHub eller Netlify frontend.
- Serveren krever eksplisitt godkjent tester og eksakt Netlify-opprinnelse. Den er foreløpig avstengt for alle nettadresser.
- Server-API: `glemfri-training`, autentiserte requests, svar og progresjon lagres server-side.
- Innholdet er medisinsk læringsmateriale; ikke medisinsk beslutningsstøtte.

## Publisering på en egen Netlify-side

1. I Netlify, velg **Add new project → Import an existing project → GitHub** og velg kun dette repositoryet.
2. Branch: `main`. Bygginnstillinger kommer fra `netlify.toml`.
3. Opprett miljøvariabler: `SUPABASE_URL=https://xeljauaqczmghlqjzfcq.supabase.co` og `SUPABASE_PUBLISHABLE_KEY` fra **den nye** Supabase-instansen (public publishable key).
4. Deploy kun fra `secure-test/dist`. Ikke velg rotmappen eller `secure-test/site` som publish directory.
5. Gi eieren den nye `*.netlify.app`-adressen slik at den kan godkjennes i `secure_config.allowed_origin`.
6. Opprett testbruker i den nye Supabase Auth-instansen og godkjenn denne brukeren i `secure_access`.
7. Utfør tilgangstester og API-sikkerhetstester før inviterte testere får tilgang.

## Avgrensninger

Bare frontend er synlig for nettbrukere. Nettlesere kan fortsatt kopiere HTML/CSS/JavaScript, vist oppgaveinnhold og skjermer. Spørsmålsbank, fasit, EKG-generator og FSRS-logikk er derimot kun på serveren. Ingen fullstendig kopibeskyttelse kan garanteres.

Se `secure-test/README.md` for teknisk status og kjente mangler. Dette er en pilot og ennå ikke en komplett 1:1-kopi av originalens funksjoner.
