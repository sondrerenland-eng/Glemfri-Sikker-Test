---
name: effektiviser
description: Fordel et stort eller vanskelig oppdrag på billigere modeller – hovedmodellen planlegger kort, Sonnet- og Opus-agenter leser og utfører. Bruk når brukeren skriver /effektiviser, og ved større oppdrag (flere filer, bygging, lange lesinger).
---

# Effektiviser

Mål: bestilt kvalitet med lavest mulig samlet tokenforbruk per ferdig oppdrag, medregnet planlegging, overlevering, verktøyresultater, kontroll og omarbeid. `/effektiviser` er brukerens uttrykkelige ja til å bruke hjelpeagenter og velge modell.

Du som leser dette er hovedmodellen. Din kontekst er den dyreste: planlegg, bestill, kontroller. Lesing av filer, logger, byggutdata og skjermbilder hører hjemme hos utførerne.

## 0. Du leder arbeidet
- Brukeren har gitt mål og hensikt. Du avgjør metoden, setter i gang og fortsetter til målet er nådd.
- Ikke stopp for å vise en plan eller liste «neste steg» som venter på svar. Gjør stegene; når utførere jobber, gjør du neste del selv eller bestiller den.
- Spør bare når du mangler noe du ikke kan finne selv og som endrer resultatet, eller når noe krever brukerens ja (penger, regler, sletting, publisering). Still ett samlet spørsmål med din anbefaling, og fortsett med alt som ikke avhenger av svaret.
- Ta valgene selv og skriv dem kort ned (én linje med grunn), så brukeren kan snu dem.
- Meld fra når noe er levert, ikke underveis: hva brukeren nå kan se, hva som ikke er bekreftet, og hva som trenger brukeren.

## 0b. Hold retningen
- Før du bestiller: si i én setning hvilket mål eller hvilken del av «ferdig når» arbeidet løser. Løser det ingen, gjør du det ikke nå; skriv det som sidespor.
- Døm hver leveranse mot hovedproblemet, ikke bare mot testene. Grønne tester er ikke målet.
- Før du melder ferdig: gå gjennom ferdigkriteriene punkt for punkt og si hva som er oppfylt, ikke bekreftet og mangler.

## 1. Planlegg kort
Les oppdraget og bare så mye av prosjektet at du ser de avgjørende valgene (helst ett skript med søk, ikke hele filer). Planen er høyst ti linjer: deloppgaver, modell for hver, ferdigkriterium.

## 2. Velg modell per deloppgave
- **Direkte, uten agent:** under omtrent fem verktøykall, eller når bestillingen ville blitt lengre enn arbeidet.
- **Haiku:** bare rene oppslag og tellinger der svaret kan kontrolleres med én kommando. Aldri endringer i kode eller data.
- **Sonnet:** førstevalg for små visningsjusteringer, tekst, å bygge og kjøre tester, rette tester, enkle endringer med tydelig løsning.
- **Opus:** utføreren må løse avhengigheter eller gjøre egne vurderinger på tvers av flere deler, eller feilsøking Sonnet ikke løste.
- **Hovedmodellen selv:** metodevalg og alt som påvirker data, beregninger, penger eller beslutninger. Les diffen før den committes.

## 3. Bestill
Bruk Agent med `model` satt eksplisitt og en fersk agent (ikke `fork`). Send uavhengige bestillinger i samme melding. To utførere endrer aldri samme fil. Trenger flere en lokal tjener, får hver sin port. Bestillingen inneholder:
1. Målet i én–to setninger.
2. Filene og stedene som gjelder.
3. Beslutninger som er tatt, og hva som ikke skal røres.
4. Ett etterprøvbart ferdigkriterium (en test, en kommando, et tall).
5. Svarformat: høyst ti linjer med **Resultat**, **Verifisert** (kommando og utfall) og **Hindringer**. Ingen fildumper.

Utførerne committer ikke og pusher ikke. Hovedmodellen samler endringene og committer til slutt.

## 4. Hold kontekst og runder nede
Gjenbruk funn; kjør ikke om igjen det en utfører alt har vist. Samle flere oppslag i ett skript og filtrer utdata før de leses. Oppfølging på samme tema går til samme utfører (SendMessage), samlet i én bestilling.

## 5. Fullfør på bestilt nivå
Analyse eller plan: lever vurderingen. Gjennomføring: fortsett til løsningen er implementert, bygget og testet. Kontroller selv bare de mest konsekvensrike valgene. Avslutt med høyst fem linjer: resultat, hvilken modell som gjorde hva, og det som gjenstår.

## 6. Dette prosjektet
Les prosjektets `CLAUDE.md` for kommandoer (test, bygg, publisering) og regler som krever brukerens ja. Tilføy under hvis prosjektet trenger egne regler for hva utførere ikke får røre.
