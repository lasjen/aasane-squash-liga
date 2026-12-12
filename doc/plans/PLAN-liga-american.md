# Plan: spille ligarunden som American

Admin skal før start kunne velge om torsdagens runde spilles som **Grupper** (dagens ligaformat)
eller **American**. I American spilles korte kamper på 21 poeng, og etter hver omgang møter de
med flest poeng hverandre. (I padel kalles denne varianten oftest «Mexicano».)

Ord brukt i planen: en **runde** er en torsdag, som ellers i appen. En **omgang** er ett sett
med kamper innenfor runden, der alle spiller høyst én kamp.

## Mål

- Admin og operatør velger spilleform per runde. Standard er Grupper.
- Velges American, velger admin også om resultatet skal påvirke rankingen.
- Admin velger om American-runden har et fast antall omganger eller spilles **til tiden er ute**.
- Valgene kan endres til runden startes, og igjen etter «Reset runde».
- Spillerne ser på Påmelding hvilken spilleform det blir.
- Appen setter opp kampene omgang for omgang og viser en løpende tabell.
- Grupperunder virker akkurat som i dag.

## Beslutninger som er tatt

- **21 poeng betyr totalt 21 ballvekslinger**, for eksempel 13–8. Det blir aldri uavgjort.
- **Admin velger om resultatet skal påvirke rankingen** når American velges. Valget gjøres per runde,
  er påkrevd og har ikke noe forhåndsvalg. Det låses når runden startes.
- **Runden kan spilles til tiden er ute.** Kamper kan startes til det er 10 minutter igjen av runden.
  En av spillerne må trykke «Start kamp» før fristen, ellers spilles ikke kampen.
- **En kamp som ikke spilles, eller ikke blir spilt ferdig, gir 11 poeng til begge.**
- Valget gjelder bare American. I grupperunder bygger finalene på de første kampene, så der må alle spilles.

## Åpne spørsmål

Planen er skrevet etter forslagene. Ingen av dem hindrer oss i å begynne.

| # | Spørsmål | Forslag |
|---|---|---|
| 1 | Hvor mange omganger ved fast antall? | Admin velger 2–8 før start. Standard er 4. Runden kan avsluttes tidligere. |
| 2 | Hvem møtes i første omgang? | Øvre mot nedre halvdel av rankingen: med 8 spillere 1–5, 2–6, 3–7 og 4–8. Det skiller nivåene raskt. Alternativet er naboer (1–2, 3–4), som gir jevnere kamper i første omgang. |
| 3 | Hva får den som står over ved oddetall? | 11 poeng, omtrent en halv kamp. |
| 4 | Skal dameligaen skilles ut i American? | Nei, alle spiller sammen. Dameligaens ranking endres aldri av en American-runde. |
| 5 | Hva om en spiller som leder, lar være å starte kampen for å få 11 poeng? | Ingen egen regel i første versjon. Admin kan starte kampen for spillerne. |

**Tid:** en kamp på 21 ballvekslinger tar anslagsvis 8–10 minutter med bytte. Med 16 spillere er
det 8 kamper per omgang. På 4 baner gir det rundt 20 minutter per omgang, altså omtrent 4 omganger
på 90 minutter. På 3 baner blir det omtrent 3. Anslaget bør prøves i praksis. Er antallet usikkert, passer
«Til tiden er ute» best. En kamp som startes rett før fristen, har 10 minutter på seg.

## Regler

### Poeng og tabell

- Hver spiller får poengene sine i kampen: 13–8 gir 13 og 8 poeng.
- Tabellen sorteres etter:
  1. flest poeng
  2. flest seire
  3. innbyrdes oppgjør, når bare to står likt
  4. ranking før runden (uten ranking sist)
- Å stå over gir 11 poeng, men teller ikke som seier eller kamp.
- En kamp som ikke ble spilt eller ikke ble spilt ferdig, gir også 11 poeng til begge, uten seier, tap eller kamp.
  Stillingen i en avbrutt kamp brukes ikke.

### Oppsett av omganger

1. **Omgang 1** settes opp etter ranking (spørsmål 2).
2. **Senere omganger** settes opp fra toppen av tabellen: nr. 1 møter nr. 2, nr. 3 møter nr. 4 osv.
   Har to allerede møttes, brukes nærmeste motstander nedover som de ikke har møtt.
3. Går det ikke opp uten omkamp, tillates omkamp, men helst ikke mot motstanderen fra forrige
   omgang.
4. **Ved oddetall** står én over: den nederste i tabellen blant dem som har stått over færrest ganger.
   I omgang 1 er det den lavest rangerte.
5. Det trengs minst 4 spillere. Alle antall fra 4 og opp går opp, også 5.

### Gangen i runden

1. «Start runde» lager omgang 1.
2. Spillerne registrerer og bekrefter resultater som i dag. Admin kan også registrere dem.
3. Når alle kampene i omgangen har resultat, kan admin trykke **«Start neste omgang»**. Det skjer ikke
   automatisk, så feil kan rettes før de påvirker oppsettet. Ubekreftede resultater gir et varsel,
   men stopper ikke, på samme måte som for «Avslutt runde».
4. Etter siste omgang lager «Avslutt runde» resultatlisten. Admin kan også avslutte tidligere, så
   lenge omgangen som er i gang, har alle resultatene.

Punkt 4 gjelder fast antall omganger. Spilles runden til tiden er ute, gjelder reglene under.

Rettes et resultat etter at neste omgang er satt opp, oppdateres tabellen, men ikke kampene som
allerede er satt opp.

### Til tiden er ute

Fristen for siste kampstart er rundens sluttid minus 10 minutter: 19:50 når runden slutter 20:00.
Admin kan endre antall minutter før start. Endres sluttiden underveis, flyttes fristen tilsvarende.

1. **Start kamp:** en av de to spillerne trykker «Start kamp», og tidspunktet lagres. Admin kan også gjøre det.
   Serverens klokke avgjør, i norsk tid: 19:49 godtas, 19:50 avvises.
2. **Resultat:** spillerne kan bare registrere resultat i en kamp som er startet.
3. **Ny omgang:** «Start neste omgang» virker som ellers, uten øvre grense for antall omganger, men bare før fristen.
4. **Etter fristen:** kamper som ikke er startet, vises som «Ikke spilt». Startede kamper kan spilles ferdig, og
   resultatet registreres som vanlig.
5. **Glemte noen å trykke,** kan admin registrere resultatet likevel. Da regnes kampen som startet.
6. **Avslutt runde** krever ikke resultat i alle kamper. Kamper uten resultat gir 11 poeng til begge. Er noen
   av dem startet, får admin først et varsel med kampene, siden resultatet kan være glemt. Er fristen ikke
   passert, varsles det også om kamper som ikke er startet.

Retter admin en slik kamp etter at runden er avsluttet, erstatter resultatet de 11 poengene.

### Ranking

| Valg | Hva skjer når runden avsluttes |
|---|---|
| **Påvirker rankingen** | «Alle» oppdateres etter samme regler som i en grupperunde: deltakerne bytter plass etter sluttabellen, maks rankingendring gjelder, og de som ikke var med, rykker opptil 2 plasser ned. |
| **Påvirker ikke rankingen** | Ingen rykker opp eller ned, heller ikke de som ikke var med. |

- Sluttabellen er resultatlisten. Byttet mellom gruppene ved gruppegrensene finnes ikke i American.
- Kvinner som ellers spiller dameliga, regnes som vanlige deltakere i «Alle» og kan rykke opp og ned der.
- En trukket spiller er fortsatt deltaker og plasseres etter poengene sine. I en runde som påvirker
  rankingen, kan det gi et stort fall for den som drar tidlig.

### Spillere som drar eller kommer sent

- **Drar:** admin trykker «Trekk spiller». Spilte kamper og alle poeng så langt beholdes, også for å stå over i
  tidligere omganger. Den uspilte kampen i
  omgangen slettes, og motstanderen regnes som å stå over. Spilleren settes ikke opp i nye omganger.
- **Kommer sent:** støttes ikke etter start i første versjon. Admin kan bruke «Restart runde» hvis det
  ikke er registrert resultater av betydning.

## Datamodell (migrering 0030)

| Tabell | Endring |
|---|---|
| `rounds` | `format` (ny enum `round_format`: `groups`, `american`), `NOT NULL DEFAULT 'groups'` |
| `rounds` | `american_stages smallint NOT NULL DEFAULT 4`, mellom 2 og 8 |
| `rounds` | `american_last_start_minutes smallint` null: minutter før slutt for siste kampstart, mellom 1 og 60. Null betyr fast antall omganger. Er den satt, brukes ikke `american_stages` |
| `rounds` | `affects_ranking boolean NOT NULL DEFAULT true`. Alltid `true` for grupperunder (sikres med en `CHECK`) |
| `matches` | `stage smallint` null: omgangen i American, null i grupperunder |
| `matches` | `started_at timestamptz` null og `started_by_id` null (spiller): når kampen ble startet og av hvem. Brukes bare når runden spilles til tiden er ute |
| `matches` | `matches_games_check` tillater 0–21 med sum 21 når `stage` er satt. Ellers gjelder 0–3 som i dag |
| `round_group_players` | `withdrawn_stage smallint` null: omgangen spilleren trakk seg i |
| `round_results` | `points smallint` null: totalpoeng i American, inkludert for å stå over |

**Kampene gjenbruker `matches`.** Alle deltakerne legges i én `round_groups`-rad (`open`, nummer 1), og
poengene lagres i `player1_games` og `player2_games`. Navnene passer dårlig for poeng, men da virker
låsing, bekreftelse, retting, logg og telling av manglende resultater uten en parallell løsning.
Kolonnekommentarene må forklare dette.

**Hvem som står over lagres ikke.** Det er spilleren i gruppen som ikke har kamp i en omgang. En trukket
spiller får ikke poeng for omganger uten kamp fra og med omgangen de trakk seg i (`withdrawn_stage`).

**«Ikke spilt» lagres heller ikke.** Det er en kamp uten resultat når runden er avsluttet, eller en kamp som ikke
er startet når fristen er passert. De 11 poengene regnes ut i tabellen og skrives ikke som resultat på kampen.

Antall poeng (21), poeng for å stå over eller for en kamp som ikke ble spilt (11), og standard frist
(10 minutter) er konstanter i koden.

Migreringen gir eksisterende runder `groups` og endrer ingen resultater. Lag den med
`npm run db:generate -- --name american`. Virker det ikke i Claudes sandkasse, skrives den for hånd
og kontrolleres med `db:generate` etterpå.

## Kodeendringer

### Ny ren logikk: `src/lib/american.ts`

Uten database, som `standings.ts`, så alt kan testes:

- `americanTable(seeds, matches, withdrawn)`: tabellen med poeng, seire, tap, antall ganger over og kamper som
  ikke ble spilt. Den som kaller, markerer hvilke kamper som regnes som ikke spilt
- `lastStartAt(date, endsAt, minutes)`: fristen på samme form som `osloNow`, så de kan sammenlignes direkte
- `planFirstStage(seeds)` og `planNextStage(table, matches)`: kampene og hvem som står over
- `parseAmericanScore(a, b)`: to heltall fra 0 til 21 med sum 21

Søket etter motstandere uten omkamp trenger en øvre grense, så det ikke henger med mange spillere.
Nås grensen, tillates omkamp.

### Server

| Fil | Endring |
|---|---|
| `src/app/actions/admin-round.ts` | Ny `setRoundPlayFormat` (bare status `open`), som lagrer spilleform, antall omganger eller frist, og `affects_ranking`. Avviser American uten valg om ranking, og en frist som ikke er etter rundens starttid. Nye `startNextStage` (avvises etter fristen) og `withdrawPlayer`. |
| samme, `startRound` og `restartRound` | Velger `buildGroups` eller ny `buildAmerican` ut fra `format`. |
| samme, `setRoundTime` | Avviser en sluttid som gjør at fristen ikke er etter starttiden. |
| samme, `finishRound` | Fast antall omganger: samme krav om resultat i alle kamper. Til tiden er ute: kamper uten resultat godtas når admin har bekreftet varselet (`finishRoundWithoutResults`). Virker også før siste omgang. |
| samme, `movePlayer`, `addToGroup`, `removeFromRound` | Avvises i en startet American-runde. De kaller `regenerateGroupMatches`, som ville slettet alle kampene. Må stoppes på serveren, ikke bare skjules. |
| `src/lib/round-matches.ts` | `getRoundMatches` returnerer `stage`. |
| `src/lib/match-results.ts` | `lockMatch` returnerer `format`. |
| `src/app/actions/results.ts` | Alle de tre stedene som kaller `parseScore`, velger regel etter `format`. Ny `startMatch` for spillerne i kampen og admin. Spillere avvises hvis kampen ikke er startet. Registrerer admin resultatet, settes `started_at` hvis den mangler. |
| `src/lib/round-results.ts` | `saveRoundResults` bruker `americanTable` som resultatliste for American. Er `affects_ranking` sann, brukes dagens utregning for «Alle» (`rankLeague` og snapshot) med denne listen. Ellers lagres bare resultatlisten. |
| samme, `finishedRoundEditProblem` | Runder som ikke påvirker rankingen, skal ikke låse retting av en tidligere runde, og kan selv alltid rettes. Runder som påvirker den, følger dagens regel. |
| `src/lib/rounds.ts`, `src/lib/round-history.ts` | Henter `format`, `american_stages`, `american_last_start_minutes` og `points`. |

- `startNextStage` låser runden og får med omgangen admin så på siden. Er den allerede passert, skjer
  ingenting. Da lager ikke et dobbeltklikk to omganger.
- `startMatch` låser kampen og sjekker fristen på serveren. Er kampen allerede startet, beholdes det første tidspunktet,
  så det gjør ikke noe om begge spillerne trykker.
- `groupStandings` må ikke brukes for American. Med 4 spillere ville den tolket kamp 3 og 4 som finale
  og bronsekamp.
- I `round_results` settes `group_number = 1` og `group_position = position`. `ranking_before` lagres
  første gang og brukes på nytt ved retting, så likt antall poeng avgjøres likt. `ranking_after` er null
  når runden ikke påvirker rankingen.
- Valg av spilleform, kampstart, ny omgang og trekking av spiller loggføres i `audit_log`.

### Admin: Ligarunde

- **Innstillinger:** nytt felt «Spilleform» øverst, og når American er valgt: «Lengde» («Fast antall omganger» eller
  «Til tiden er ute»), med «Antall omganger» eller «Siste kampstart, minutter før slutt», og «Skal resultatet
  påvirke rankingen?» (Ja/Nei, må besvares).
  «Kampformat» (best av 3/5) skjules for American. Etter start vises valget som låst.
- **Spillere, før start:** viser valgt spilleform og om rankingen påvirkes ved «Start runde». Forhåndsvisningen viser kampene i
  omgang 1 i stedet for grupper. Regelen om gruppestørrelser og meldingen om dameliga gjelder ikke.
- **Etter start:** «Omgang 2 av 4», kampene i omgangen, tabellen og tidligere omganger. «Start neste
  omgang» er hovedknappen. «Edit» erstattes av «Trekk spiller». Teksten ved «Avslutt runde»
  sier bare at rankingen oppdateres når den faktisk gjør det.
- **Til tiden er ute, etter start:** «Omgang 2 · siste kampstart 19:50», og for hver kamp «Ikke startet», «Startet 19:42»,
  resultat eller «Ikke spilt». Admin har «Start kamp» på kamper som ikke er startet. Etter fristen er «Avslutt runde»
  hovedknappen.

Siden er allerede på 825 linjer, så American-visningen legges i egne filer i samme mappe.

### Spillersidene

- **Påmelding:** «Denne runden spilles som American: korte kamper på 21 poeng», og om
  resultatet påvirker rankingen. Spilles runden til tiden er ute, vises også siste kampstart. Det samme vises på Liga.
- **Liga:** spillerens kamp i omgangen øverst (eller «Du står over denne omgangen»), så tabellen, så
  resten av kampene. Siden oppdateres ikke av seg selv i dag, så spillerne må laste den på nytt for å se
  neste omgang. Automatisk oppdatering kan vurderes senere.
- **Start kamp:** spilles runden til tiden er ute, viser spillerens kamp «Start kamp» og «Må startes før 19:50».
  Resultatskjemaet kommer når kampen er startet. Etter fristen står det «Kampen ble ikke startet i tide. Begge får
  11 poeng.»
- **Resultatskjema:** spilleren velger egne poeng, og motstanderens fylles ut som 21 minus disse.
- **Resultater:** kolonnene Poeng, Kamper og Omganger over, uten Gruppe. Kamper uten resultat vises som «Ikke spilt (11–11)». Ranking vises bare når runden
  påvirket den, ellers står det «Runden påvirket ikke rankingen». Kampene vises per
  omgang. «Best av N» byttes med «American» i listen og overskriften.
- **Regler:** egen seksjon om American, med tallene hentet fra konstantene.
- **README:** tabelloversikten og avsnittet om Ligarunden oppdateres.

## Rekkefølge

1. `src/lib/american.ts` med tester
2. Skjema og migrering
3. Serverlogikk: start, resultater, neste omgang, avslutning og sperrer
4. Admin-sidene, med valget av spilleform til slutt
5. Spillersidene, Resultater, Regler og README

Hvert steg skal kunne bygges for seg. Valget blir synlig for admin først når resten av admin-flyten virker.
Steg 4 og 5 bør rulles ut samlet, så spillerne ikke møter en American-runde uten riktige sider.

## Testing

**Automatisk (Vitest)**, kjøres med `npm test` i egen terminal:

- tabell: poeng, seire, innbyrdes oppgjør, ranking, stå over og trukket spiller
- første omgang med partall og oddetall
- neste omgang: toppen møtes, omkamp unngås, og ingen står over to ganger før alle har gjort det én gang
- 4 spillere og 8 omganger, der omkamper ikke kan unngås
- 64 spillere og 8 omganger, for å sjekke at oppsettet går raskt
- poengregelen: 13–8 og 21–0 godtas, 13–9 og 21–15 avvises
- kamper som ikke ble spilt: 11 poeng til begge, uten seier, tap eller kamp
- fristen: 20:00 minus 10 minutter er 19:50. 19:49 er før fristen, 19:50 er ikke
- eksisterende tester for grupper og ranking er uendret

**Manuelt lokalt:**

1. Spill en hel American-runde med 8 spillere som ikke påvirker rankingen. Rankingen skal være helt lik
   før og etter. Gjenta med en som påvirker den: deltakerne skal bytte plass, maks rankingendring skal
   holde, de som ikke var med, skal rykke ned, og dameligaens ranking skal være uendret.
2. Gjenta med 7 spillere. Én skal stå over per omgang og få 11 poeng.
3. Trekk en spiller midt i en omgang.
4. Rett et resultat både i en tidligere omgang og etter at runden er avsluttet.
5. Reset runden, bytt til Grupper og start på nytt.
6. Spill en vanlig grupperunde og kontroller at alt er som før, også rankingen.
7. Avslutt en American-runde etter en grupperunde. Grupperunden skal fortsatt kunne rettes hvis
   American-runden ikke påvirker rankingen, og være låst hvis den gjør det.
8. Prøv å velge American uten å svare på om rankingen påvirkes. Det skal avvises.
9. Spill en runde til tiden er ute, med sluttid kort fram i tid. La én kamp få resultat, én være startet uten resultat
   og én ikke være startet. Etter fristen skal «Start kamp» avvises, også fra en side som ble åpnet før fristen.
   Den startede kampen skal fortsatt kunne få resultat. Avslutt uten: admin skal få varsel, og spillerne i begge
   kampene uten resultat skal få 11 poeng.
10. Rett en av disse kampene etter avslutning. Resultatet skal erstatte de 11 poengene.

## Ikke med i første versjon

- American som standard for alle nye runder
- Double eller bytte av makker
- Fordeling av kamper på baner
- Andre poengsummer enn 21
- «Til tiden er ute» for grupperunder
- Nedtelling eller varsel når fristen nærmer seg
- Spillere som legges til etter start
- Samlet poengtabell over flere torsdager
