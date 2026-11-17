# Glemfri Sykdomslære — migrering uten nytegning

## Kilde og avgrensning

- Original: `sondrerenland-eng/Glemfri` / `main`, SHA `3cb30efc014570323f6abf624a784c083b3e2fdc`.
- Privat arbeidsgren: `kopi-original-design`, mappen `original-copy/`.
- 99 originale kildefiler er kopiert byte-for-byte, alle med samme Git-blob-SHA som originalen.
- Dekker komplette originale UI-moduler, gate/innlogging, byggeskript, 78 sykdomslære-fagfiler og kliniske standardmenyer.
- Originalens produksjonskonfigurasjon `app/web/config.json` er med vilje IKKE kopiert. Ingen prod-kobling eller hemmelige nøkler skal til test.
- Test-API: `xeljauaqczmghlqjzfcq` på brukers Hotmail-Supabase. Ikke skriv til produksjonsprosjektet `ynaqopvyfgwagyrfvxnx`.
- Eksisterende `main` i testrepo og Netlify-siden er IKKE erstattet. De inneholder fremdeles den gamle forenklede piloten.

## Utseende skal være identisk med originalen

Bruk koden i `original-copy/app/assets/src/1_head.html` og de originale visnings- og hendelsesmodulene; ingen omskriving av layout til nye kort/menyer.

Sjekk mot original for:
1. Splash, logo, typografi, farger, glassflater, mørk/lys modus, iPad-visning og universell utforming.
2. Fast fanelinje: **Hjem**, **Flervalg**, **Eksamen**, **Fremgang**.
3. Hjem: studieplan, temaer, mål, aktiviteter, kort og progresjon.
4. Flervalg: temavalg, økter, tilbakemeldingsvisning, repetisjon.
5. Eksamen: fritekst, oppgavevalg, prøveeksamen, sensorveiledning.
6. EKG: rytmer, grafikk og den pedagogiske lesefunksjonen.
7. Drill for normalverdier og legemidler.
8. Pasientkasus med opprinnelige kliniske menyer, monitor, funn, tiltak og vurdering.
9. Profil, innstillinger, rapportering, undersøkelse, adminpanelets fem faner.
10. Installering og påminnelser: verifiser funksjon før aktivering; aldri cache full spørsmålsbank.

## Sikker backend: det som allerede finnes

I den isolerte testinstansen finnes private oppgaver og tjenester for:
- 763 MC-spørsmål + 30 normalverdier + 32 legemiddel-Drill.
- 87 fritekstoppgaver.
- 12 pasientkasuser med 71 trinn.
- 14 EKG-rytmer, generering som PNG på server.
- Serverbasert FSRS/progresjon, fasit, oppgavesesjon, uttakskvoter.
- Auth med kallenavn/passord og rolle-godkjenning.
- Serverstyrt admin og tilbakemeldinger.

Dette er IKKE full kompatibilitet med originalens detaljert rikere klientfunksjoner.

## Konkret portering uten kompromiss med originaldesign

### Trinn A — datakontrakt
- Bygg serverstyrt katalog med originalens emner, grupper, temaer og eksamensmetadata (uten oppgavetekst, fasit eller kilder som avslører svar).
- La originalens `DATA`-avhengige navigasjon bruke katalognivået, ikke `window.DECK` med alle svar.
- Ingen nedlasting eller offline-cache av `deck.json`; aldri `window.DECK=full_bank`.

### Trinn B — øving
- Behold de opprinnelige `vHjem`, `vFlervalg`, `vQuiz` og `vResult` DOM-komponentene og CSS.
- `next` og `answer` går til `glemfri-training`; server avgjør oppgavetrekk, fasit og progresjon.
- Fjern lokal FSRS- og score-logikk fra publiserte bundles (kan beholdes i private original-referansefiler, ikke i publisering).
- Tren 1:1 mot originalens animasjoner og responsive visning.

### Trinn C — eksamen, kasus og EKG
- Gjenbruk originale `vTask`, `vMock`, `vCase`, `vEkg` og `vEkgLes` i stedet for nytegnet UI.
- Utvid serverens API for originalens prøveeksamen, kliniske undersøkelser/tiltak og fritekstvurderinger.
- EKG-signal/simuleringskoden skal kun eksistere på serveren; klienten viser bilde, spiller opp originalt kontrollgrensesnitt.
- Sikre at spørsmål/funn/tiltak ikke utleveres før aktuell handling.

### Trinn D — tilgang, admin og rapporter
- Behold originalens `gate.js` visningsfunksjoner for kallenavnregistrering og adminfaner.
- Koble til `secure_profiles` og `secure_access` gjennom serverautorisert API, ikke direkte klient-SQL.
- Første bruker admin via atomisk transaksjon; registrering og ventende tilgang må testes fra ende til ende.

### Trinn E — streng lanseringsport
- Uavhengige skjermbilder sammenlignes med original på mobil/iPad, lyst/mørkt, alle hovedskjermer.
- Funksjonstester på alle synlige knapper og flows; manglende funksjoner = ikke ferdig.
- Inspeksjon av publisert nettverk, service worker, Cache Storage, localStorage og JS-bundle: ingen full bank, sensitiv logikk eller prod-konfig.
- Anonym tilgang, utløpt tilgang, vanlig tester, admin, masseuthenting og parallelle API-kall testes.
- Bare når alle punkter består: oppdatere separat Netlify-side. Aldri original Netlify.

## Status

**Ferdig:** eksakt kildekopi, verifisert originalt privat bygg og kontrollsummer.
**Ikke ferdig:** servertilpasning av alle originale UI-interaksjoner, visuell regresjonstest, full sikkerhets-/funksjonstest.
**Ikke publisert:** originalens JS, quiz-bank eller layoutkopien. Den gamle enkle Netlify-piloten står uendret.

Å publisere originalens uendrede `app.js` / `deck.js` ville bryte sikkerhetskravet. Ikke gjør det.
