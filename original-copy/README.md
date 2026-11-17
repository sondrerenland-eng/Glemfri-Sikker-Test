# Glemfri — verifisert kopi av originalkoden

Denne mappen er en nøyaktig kildekopi fra det private, originale GitHub-repositoriet `sondrerenland-eng/Glemfri`, grenen `main`, for den isolerte sikkerhetsmigreringen.

**IKKE PUBLISER original-copy til Netlify, ikke hent inn originale sky-nøkler og ikke bruk de opprinnelige byggeskriptene for offentlig publisering.** Originalens frontend har lokal EKG-generering, repetisjonsalgoritmer og tilgang til hele oppgavebanken, som må erstattes med serverkall før en sikker testutgave kan distribueres.

Inneholder original layout (1_head.html), hele grensesnittet, alle originale brukerstrømmer (2_core.js, 2b_ecg.js, 3_views.js, 4_events.js), innlogging/admin (gate.js), byggeskript og **originale sykdomslære-kildefiler**, bare i dette private GitHub-arbeidsområdet.

Kun `secure-test/site` via `secure-test/scripts/build_site.py` er konfigurerbar for publisering fra den eksisterende `main`-grenen. Arbeidsgrenen `kopi-original-design` skal ikke publiseres.

## Målet med migreringen

1. Gjenskap layout, komponenter, menystruktur, knapper, animasjoner og brukerflyt **fra disse faktiske originalfilene**, ikke med en ny forenklet frontend.
2. Flytt svar, oppgaveutvalg, sensorveiledninger, FSRS, EKG-simulering, kasusregler og administratoroperasjoner til det isolerte testprosjektet `xeljauaqczmghlqjzfcq`.
3. Eksponer ikke komplette oppgavebanker, svarnøkler, simuleringer eller pasientkasus som klientfiler.
4. Test visuelt og funksjonelt mot originalen før publisering. Ingen deler av original-repositoriet, den originale Netlify-siden eller produksjonsdatabasen skal skrives til.
5. Tilgangsmodell for testere: kun Netlify-side, med personlig kallenavn og passord; første konto er administrator.

**Status:** Original kilde og faginnhold er kopiert til privat arbeidsgren, men **selve sikkerhetsporteringen av originalgrensesnittet er ikke ferdig**. Dagens publiserte testside bruker fortsatt den gamle, forenklede frontend-utgaven.
