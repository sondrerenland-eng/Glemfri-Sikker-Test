# Glemfri Sykdomslære – sikker testutgave

## Status 17. november 2026

Dette er en separat, privat utviklingsversjon. Originalen på GitHub-grenen main er urørt.

- GitHub: privat gren glemfri-sikker-test.
- Supabase: isolert prosjekt xeljauaqczmghlqjzfcq (eu-west-1).
- Edge Function: glemfri-training, versjon 5, ACTIVE og verify_jwt=true.
- Nett: ny Netlify-side **ikke opprettet**. Serveren nekter forespørsler inntil ny opprinnelse er godkjent.
- Testkonto: ingen opprettet/godkjent. Full ende-til-ende-test gjenstår.
- Dette er en **pilot**, ikke en ferdig 1:1-migrering av originalens design og funksjoner.

## Hva som er serverbasert

1. Flervalg: 763 oppgaver i private Postgres-tabeller.
2. Drill: 30 normalverdier og 32 legemidler, fra server i små porsjoner.
3. Fritekst: 87 spørsmål med privat lagret sensorveiledning. Veiledningen gis først etter innlevert svar, uten automatisk karaktersetting.
4. EKG: originalens syntetiske rytme- og bølgegenerator med 14 rytmer, kjørt kun i Edge Function.
5. Kasuser: 12 pasienter, 71 trinn, med serverstyrt kasusøkt. Ett trinn vises om gangen; svar og forklaringer holdes tilbake til innsending. Støtte for enkeltvalg, flere riktige, rekkefølge og fritekst.
6. FSRS: repetisjonsintervaller og brukerprogresjon beregnes på serveren for flervalg, Drill og EKG.
7. Oppgavesesjoner, svarkontroll, tilgangsgodkjenning, utløpsdato og ratebegrensning i server/privat database.

Nettleseren får bare UI-kode og det innholdet som trengs for **akkurat nåværende oppgave**. Den får aldri komplette svarsett, hele kasusbanken eller EKG-generatoren.

## Verifiserte sikkerhetstiltak

- Alle 9 secure_* tabeller har Row Level Security.
- Både anon og authenticated mangler direkte SELECT på disse tabellene.
- Alle endepunkter krever Supabase JWT og serveroppslag i secure_access med gyldig utløp og ikke-tilbakekalt tilgang.
- Edge Function krever eksakt nettstedsopprinnelse fra privat secure_config. allowed_origin er fremdeles tom, slik at **alle** nettklienter er blokkert.
- Forespørselsgrenser i database per godkjent bruker, med grense per minutt og dag.
- Oppgavesesjoner knyttet til bruker-ID, ett svar per økt, tidsavgrensning og låsing mot dobbel levering.
- Klienten bruker kun en offentlig publishable-nøkkel, lagrer ikke hele datasett offline og bevarer ikke påloggingssesjonen permanent i localStorage.
- Netlify bygges kun fra secure-test/dist med public-buildkontroll. Bygget er låst til testprosjektets Supabase-adresse.
- Supabase Security Advisor viser kun INFO om RLS uten policy på de ni private tabellene; dette er tilsiktet, siden ingen klient skal ha tilgang.

Dette er kontroll av oppsett og kodestruktur, ikke en bekreftet penetrasjonstest av publisert frontend.

## Neste steg

1. Opprett en ny Netlify-side for den private GitHub-grenen glemfri-sikker-test.
2. Bruk build-kommando python3 secure-test/scripts/build_site.py og publiser kun secure-test/dist. Konfigurer Netlify med to miljøvariabler: SUPABASE_URL og SUPABASE_PUBLISHABLE_KEY fra det **nye** Supabase-prosjektet.
3. Kontroller at dette gir en **ny** nettadresse, forskjellig fra https://glemfri.netlify.app.
4. Sett allowed_origin til nøyaktig den nye HTTPS-adressen i den private Supabase-tabellen secure_config. Ikke sett originalens Netlify-adresse.
5. Opprett separat testbruker i ny Supabase Auth og legg godkjenningen i secure_access med utløpsdato. Ikke gjenbruk private prod-brukere eller -passord.
6. Kjør ende-til-ende-test: logging inn og ut, alle Drill-typer, EKG, pasientkasus, fritekst, FSRS og feilstier.
7. Test uinnlogget, ikke-godkjent og utløpt bruker, kvotegrense, dobbelt svar, forsøk på bulk-download, besøk i nettleserens DevTools, caching og tilgang til database direkte.
8. Gjennomfør medisinsk kvalitetssikring. Bevar originalen uendret inntil ny løsning er testet.

## Fortsatt ikke migrert

- Eksakt originalt Glemfri-grensesnitt og alle navigasjonsstrømmer.
- Prøveeksamen, avansert klinisk kasusmonitor med alle undersøkelser/tiltak, full dashboard-/temastatistikk, varsler og AI-chat.
- Automatisk fritekstsensur og komplett rapportering.
- Opprinnelig offlinefunksjonalitet er bevisst utelatt for å unngå at datasett lagres hos testerne.
- Live verifisering og full tilgangstesting før lansering.

## Om kopibeskyttelse

Beskyttelsen reduserer direkte massenedlasting av spørsmål og kopiering av EKG-, FSRS- og Drill-algoritmer. En godkjent bruker kan likevel lagre oppgaver, skjermbilder og informasjon som er vist i nettleseren. Frontendens HTML/CSS/JavaScript kan alltid hentes ut og etterlignes.

**Viktig:** Den opprinnelige nettsiden https://glemfri.netlify.app er ikke endret. Den eksponerer fortsatt sin publiserte frontendkode, uavhengig av hvor sikker den nye utgaven blir. Ikke gi testere GitHub-tilgang til det private originalrepositoriet; en gren er ikke et tilgangsskille mellom GitHub-kollaboratører.

Dette prosjektet er pedagogisk og må ikke brukes som klinisk beslutningsstøtte.

## Uttaksvern (17.11.2026)

Denne testversjonen har ytterligere beskyttelse:

- Ett ubesvart spørsmål per bruker per øvelsestype, med gjenopptakelse etter refresh.
- Ett aktivt pasientkasus per bruker; kasus kan gjenopptas uten å hente et nytt.
- Innholdskvote per bruker: 50 ulike innholdsenheter per UTC-dag. Ny oppgave eller nytt kasustrinn belastes først når innholdet skal utleveres.
- Alle handlinger deler en samlet serverkvote, slik at man ikke kan omgå den ved å bytte funksjon.
- Eksponering lagres server-side i secure_content_exposures. Ubesvarte spørsmål utløper etter 15 minutter.
- EKG-rytmen sendes som kurve, ikke som et skjult rhythm-ID i kasusteksten.
- Originalens main-gren, eksisterende Netlify-site og produksjonsdatabase er ikke berørt.
- Ingen ny offentlig Netlify-site er opprettet; tilgang blir fortsatt avvist så lenge allowed_origin er tom.

### Grensene

50 unike innholdsenheter per UTC-dag er et foreløpig sikkerhetsvalg. Det vil også begrense svært intensive legitime økter. Test brukeropplevelse og vurder kvoten på nytt før lansering. Kvote alene hindrer ikke manuell kopiering av innhold som brukeren faktisk får se.

### Restarbeid før levering

- Ende-til-ende-test med isolert Auth-bruker og ny Netlify-site
- Verifisering av 429-grenser, samtidige kall, utløp, gjenopptakelse, anonym tilgang og masseuthenting
- Medisinsk kvalitetssikring av EKG, kasus og oppgavefasit
- Egen privat GitHub-repo anbefales ved behov for separate GitHub-kollaboratører: en gren er ikke et tilgangsskille


## Ytterligere sikring

- Serveren gjenbruker en ubesvart oppgave ved gjentatte forespørsler; brukeren kan ikke trykke for å få ubegrenset antall nye oppgaver uten å svare.
- Maks 50 nye innholdsenheter per dag og 250 forskjellige innholdsenheter totalt per godkjent testkonto. Dette er en bevisst begrensning av testversjonen; originalversjonen berøres ikke.
- Kvoter gjelder alle API-handlinger samlet, ikke én kvote per handling.
- Oppgavesesjoner og kasusøkter kan bare være aktive én om gangen innen sin kategori. Oppgaver utløper etter 15 minutter.
- Nettklienten kan gjenoppta kasus som allerede var besvart før en sideoppfriskning.
- En lovlig bruker kan fortsatt kopiere skjermbildet og innholdet i oppgaver vedkommende har tilgang til. Disse tiltakene gjør masseuthenting vanskeligere, ikke umulig.


## Originalt innloggings- og adminoppsett (17.11.2026)

- Registrering med navn, kallenavn og passord, uten at testeren oppgir e-post. Supabase Auth får en intern syntetisk e-post med dedikert testdomene.
- Første registrering blir automatisk admin, beskyttet av transaksjonslås mot samtidig registrering. Senere konti venter på godkjenning.
- Admin kan godkjenne i 7/14/21/30/60 dager, forlenge 7 dager og avslutte tilgang; oversikt over rapporter, bruk, undersøkelse og antall spørsmål.
- Ingen adminrolle tildeles via brukerredigerbar metadata. All autorisasjon ligger i private secure_access og kontrollsjekkes for hver handling i Edge Function.
- Før eier registrerer seg: ikke del den offentlige testadressen. Den første som faktisk registrerer seg får rollen.
- Supabase Auth må være konfigurert med Confirm email OFF for syntetiske e-postadresser. Dette kan måtte gjøres manuelt i Supabase Dashboard.
- Ekte e-post, komplette datasett og originalens sensitive funksjoner blir ikke overført til nettleseren.
