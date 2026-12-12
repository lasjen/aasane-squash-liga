# Plan: juniorer i torsdagsligaen

Planen er delt i to faser:

- **Fase 1 (bygges nå):** spillere kan merkes som junior. Juniorer er ikke med i rankingene og
  kan foreløpig ikke melde seg på torsdagsligaen.
  Senere endret: admin kan åpne enkelte runder for juniorer under Ligarunde → Innstillinger
  (`rounds.allows_juniors`).
- **Fase 2 (ikke besluttet):** egen juniorliga med egen juniorranking. Klubben vurderer fortsatt
  om den skal lages. Beslutningene som allerede er tatt, er samlet nederst.

## Fase 1: juniormerking og stopp i påmeldingen

### Mål

- Admin kan krysse av «Junior» på en spiller. Standard er ikke junior.
- Juniorer er ikke med i hovedrankingen («Alle») eller i dameligaens ranking.
- Juniorer kan ikke melde seg på en runde, og admin kan ikke legge dem til. De får denne
  beskjeden på Påmelding:
  > Juniorer kan foreløpig ikke melde seg på torsdagsligaen. Åsane Squash Klubb jobber med å få
  > på plass en egen liga for juniorer.
- Krysset kan ikke endres for en spiller som er med i en runde som er startet.

### Antakelser

Disse er ikke bekreftet. Si fra hvis noen av dem er feil.

1. **Bare admin setter «Junior».** Kunne spilleren fjerne krysset selv under Innstillinger, ville
   stoppen i påmeldingen ikke virket.
2. **Ingen juniorranking i fase 1.** Uten juniorkamper finnes det ikke noe å rangere etter.
   Juniorrankingen og fanen «Junior» kommer i fase 2.
3. **Juniorer er ikke med i dameligaen.** En jente som er junior, tas ut av dameligaens ranking
   så lenge hun er merket som junior.
4. **Når en junior blir senior,** fjerner admin krysset. Spilleren får plass nederst i «Alle» ved
   neste «Oppdater ranking», sortert på nivå som andre nye spillere.

### Datamodell (migrering 0029)

- `players.is_junior boolean NOT NULL DEFAULT false` i `src/db/schema.ts`.
- Ingen andre endringer. Enumen `league` røres ikke i fase 1.

`drizzle-kit generate` virker ikke i Claudes sandkasse (esbuild er installert for arm64). Kjør
`npm run db:generate` selv, eller la Claude skrive migreringen for hånd som for 0028 og
kontroller med `db:generate` etterpå.

### Logikk

| Fil | Endring |
|---|---|
| `src/lib/leagues.ts` | `isWomensLeagueMember` gir false for juniorer. |
| `src/app/actions/admin-players.ts` (`updateRanking`) | Juniorer filtreres bort før `buildRanking` og får `ranking = null`. |
| `src/app/actions/admin-players.ts` (endre spiller) | Se «Når krysset settes eller fjernes» under. |
| `src/lib/round-results.ts` | `belongs` for «Alle» utelukker juniorer. Da kommer en junior ikke tilbake i rankingen hvis et resultat i siste avsluttede runde rettes etter at spilleren ble merket. |
| `src/lib/players/delete-player.ts` | Anonymiseringen setter `is_junior = false`. |
| `src/app/actions/signup.ts` (`signUp`) | Avviser juniorer med `melding=junior`. |
| `src/app/actions/admin-round.ts` (`addToRound`) | Avviser juniorer. |

**Når krysset settes eller fjernes** (i samme transaksjon):

1. Er spilleren i en gruppe i en runde med status `started`, avvises endringen med en
   feilmelding. Admin må vente til runden er avsluttet.
2. Settes krysset:
   - `ranking = null`, og hullet i «Alle» tettes på samme måte som når en spiller settes på pause.
   - `syncWomenRanking` kjøres, så spilleren tas ut av dameligaens ranking.
   - Påmeldinger til runder som ikke er startet, slettes. Neste på ventelisten rykker da opp.
3. Fjernes krysset, skjer ingenting mer. Spilleren har ingen ranking før «Oppdater ranking» kjøres.
4. Endringen skrives til endringsloggen, også når en påmelding ble slettet.

### Grensesnitt

| Sted | Endring |
|---|---|
| `src/app/admin/spillere/player-form.tsx`, `src/lib/admin/player-validation.ts` | Sjekkboks «Junior», ikke avkrysset som standard. |
| `src/app/admin/page.tsx` | Merkelapp «(junior)» i spillerlisten. |
| `src/app/admin/runde/page.tsx` | Juniorer kan ikke velges i «Legg til spiller». |
| `src/app/(site)/pamelding/page.tsx` | Juniorer ser beskjeden over i stedet for påmeldingsknappene. |
| `src/app/(site)/regler/page.tsx` | Kort seksjon «Juniorer» med samme beskjed. |
| `src/db/seed/players.ts` | Et par juniorer, så det kan testes lokalt. |

Rankingsiden trenger ingen endring: den viser bare spillere med plass.

### Rekkefølge og commits

1. **Vitest** med tester for dagens rankinglogikk i `src/lib/standings.ts` og `src/lib/leagues.ts`
   (ny utviklingsavhengighet og `npm test`).
2. **Datamodell:** migrering 0029, skjema, sletting av spiller og seed-data.
3. **Admin:** sjekkboksen, sperren mot endring i startet runde, uttak av rankingene og sletting
   av påmeldinger, endringslogg og merkelapp. `updateRanking` og `round-results.ts` utelukker
   juniorer.
4. **Påmelding:** `signUp`, `addToRound`, Påmelding-siden og Ligarunde.
5. **Regel-siden.**

Hvert steg skal kunne bygges og kjøres for seg.

### Testing

- **Automatisk (Vitest):** dagens regler for resultatliste, ny ranking og maks rankingendring,
  pluss at juniorer ikke regnes som medlemmer av dameligaen. Vitest bruker esbuild og kan derfor
  ikke kjøres i Claudes sandkasse. Testene må kjøres med `npm test` i din egen terminal.
- **Manuelt lokalt:**
  1. Merk en spiller med ranking som junior. Spilleren skal forsvinne fra «Alle», og plassene
     under skal rykke opp.
  2. Merk en påmeldt spiller som junior. Påmeldingen skal slettes, og ventelisten skal rykke opp.
  3. Logg inn som junior. Påmelding skal vise beskjeden, og det skal ikke gå an å melde seg på.
  4. Prøv å legge en junior til runden som admin. Det skal ikke gå.
  5. Start en runde og prøv å endre krysset på en deltaker. Det skal avvises.
  6. Fjern krysset og kjør «Oppdater ranking». Spilleren skal havne nederst i «Alle».

## Fase 2: egen juniorliga (ikke besluttet)

Ideen er en juniorliga etter mønster av dameligaen: egen ranking, egne grupper, egen
resultatliste og egen fane. Spilles bare når minst 3 juniorer er påmeldt.

### Beslutninger som er tatt

- Juniorer som ikke får spille, skal ikke ta plassen til voksne på ventelisten. De teller derfor
  ikke med i «Maks antall deltakere» når juniorligaen ikke spilles.
- Feilmeldingen ved rundestart skal regne på antall spillere som faktisk kan spille, ikke antall
  påmeldte.
- Krysset kan ikke endres for en spiller som er med i en startet runde (bygges i fase 1).
- Ligalisten (`LEAGUES` i `src/lib/leagues.ts`) endres i samme commit som migreringen, fordi
  databasens enum lages fra den. Alle steder som krever alle ligaer, fylles ut i samme commit.
- Liga-siden (`src/app/(site)/liga/page.tsx`) skal si fra til en påmeldt junior når juniorligaen
  ikke spilles.

### Teknisk skisse

- `players.junior_ranking`, `ranking_info.junior_ranking_updated_at` og enumverdien `'junior'`.
  Alle nye migreringer kjøres i én transaksjon, og en ny enumverdi kan ikke brukes i samme
  transaksjon som den legges til i. Migreringen kan derfor ikke bruke `'junior'` i en `UPDATE`
  eller `CHECK`.
- `splitLeagues` og `planRoundGroups` i `src/lib/leagues.ts` får juniorgrupper og en liste over
  juniorer som ikke får spille.
- `src/lib/junior-ranking.ts` etter mønster av `src/lib/women-ranking.ts`.
- `src/lib/round-results.ts` regner ut juniorrankingen, med maks rankingendring.
- Seed-rekkefølgen i `round-results.ts`, `round-matches.ts` og `rounds.ts` får en linje for
  `junior`.
- Fane «Junior» på Ranking, redigering under Admin → Ranking, «Resultatliste juniorliga» og
  «Juniorgruppe N».

### Åpne spørsmål

1. Skal juniorene telle med i «Maks antall deltakere» når juniorligaen spilles?
2. Når avgjøres det om juniorligaen spilles: ved påmeldingsfristen eller ved rundestart? Ved
   fristen slipper juniorene å møte opp forgjeves.
3. Skal påmeldingen til juniorer som ikke får spille, slettes eller bli stående?
4. Rykker juniorer som ikke var med, ned i juniorrankingen etter samme regel som i «Alle»?
5. Skal jenter som er juniorer, kunne velge dameliga i stedet for juniorliga?
