# aasane-squash-liga

Applikasjon for å administrere torsdagsligaen hos Åsane Squash Klubb.

Bygget med [Next.js](https://nextjs.org) (App Router), TypeScript og Tailwind CSS.

## Kom i gang

Krever Node.js 20 eller nyere og Docker.

```bash
npm install
cp .env.example .env      # databaseoppsett for lokal utvikling
npm run db:up             # starter PostgreSQL i Docker
npm run db:migrate        # oppretter tabellene
npm run db:seed           # legger inn testdata
npm run dev
```

Åpne deretter [http://localhost:3000](http://localhost:3000) i nettleseren.

### Start og stopp med skript

Når Docker kjører, kan du gjøre alt over med ett skript:

```bash
./start.sh   # .env, npm install ved behov, database, migrasjoner, testdata og dev-server
./stop.sh    # stopper dev-serveren og databasen
```

- `start.sh` lager `.env` fra `.env.example` hvis den mangler, og kjører
  `npm install` bare når `node_modules` mangler eller `package-lock.json` er
  endret. Testdata som mangler legges inn hver gang, så slettede testspillere
  kommer tilbake.
- Dev-serveren kjører i vinduet du startet fra. Stopp den med Ctrl+C eller
  med `./stop.sh` fra et annet vindu.
- `stop.sh` stopper også databasen. Dataene ligger i Docker-volumet `pgdata`
  og blir tatt vare på til neste gang.

## Database

PostgreSQL kjører i Docker (`docker-compose.yml`). Vi bruker
[Drizzle ORM](https://orm.drizzle.team) for spørringer og migrasjoner.

- `src/db/schema.ts` – datamodellen, skrevet i TypeScript
- `drizzle/` – SQL-migrasjoner generert fra modellen (sjekkes inn i git)
- `scripts/migrate.mjs` – kjører nye migrasjoner mot `DATABASE_URL`

### Datamodell

| Tabell             | Innhold                                                        |
| ------------------ | -------------------------------------------------------------- |
| `players`          | Spillere i klubben, på tvers av sesonger                       |
| `admin_sessions`   | Innloggingsøkter i konsollen, adskilt fra vanlige økter        |
| `audit_log`        | Logg over hva operatører og admins har gjort i konsollen       |
| `seasons`          | Sesonger av ligaen, f.eks. «Høst 2026»                         |
| `divisions`        | Divisjoner per sesong, nivå 1 er øverst                        |
| `division_players` | Hvilken divisjon en spiller er i (maks én per sesong)          |
| `rounds`           | Kampkvelder (torsdager) i en sesong, med status, spilleform, kampformat og klokkeslett |
| `round_signups`    | Hvem som har meldt seg på en runde                             |
| `cancelled_dates`  | Torsdager uten liga, med valgfri melding til spillerne         |
| `round_groups`     | Gruppene i en startet runde, gruppe 1 øverst, per liga         |
| `round_group_players` | Hvilken gruppe hver spiller er i, og omgangen en spiller trakk seg i (American) |
| `round_results`    | Resultatliste per liga for avsluttede runder, med ranking før og etter, og poeng i American |
| `round_ranking_snapshots` | Rankingene (Alle og dameliga) slik de var før runden ble avsluttet |
| `matches`          | Kamper i en gruppe, med status og vinner, og omgang og starttid i American |
| `match_games`      | Poeng per game i en kamp (best av fem)                         |
| `sessions`         | Innloggingsøkter (lagrer bare en hash av tokenet)              |
| `league_settings`  | Standardverdier admin setter under Innstillinger (én rad)      |

Tabellpoeng regnes ut fra kampene i stedet for å lagres, så tabellen
alltid stemmer med resultatene.

### Slik endrer du databasen

1. Endre `src/db/schema.ts`.
2. Kjør `npm run db:generate -- --name kort-beskrivelse`. Det lager en ny
   SQL-fil i `drizzle/`.
3. Les gjennom SQL-filen, spesielt hvis kolonner gis nytt navn eller slettes.
4. Kjør `npm run db:migrate` lokalt og test.
5. Commit både skjemaendringen og SQL-filen i samme commit.

Ved utrulling til produksjon kjøres `npm run db:migrate` automatisk før appen
bygges (se Utrulling under). Bare migrasjoner som ikke er kjørt fra før blir kjørt, og
Drizzle holder oversikt i tabellen `drizzle.__drizzle_migrations`.

Ikke rediger en migrasjon som allerede er kjørt i produksjon. Lag en ny i
stedet.

### Utrulling (Vercel og Neon)

Appen kjører på Vercel og databasen hos Neon. Byggekommandoen i `vercel.json`
kjører migrasjonene før `npm run build`, men bare i produksjon
(`VERCEL_ENV=production`). Feiler migreringen, stopper bygget, og den gamle
versjonen fortsetter å kjøre.

| Variabel i Vercel       | Brukes til                                                    |
| ----------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`          | Appen. Adressen med pooler (`-pooler` i vertsnavnet)           |
| `DATABASE_URL_UNPOOLED` | Migrasjonene. Direkte adresse, uten `-pooler`. Mangler den, brukes `DATABASE_URL` |

- Forhåndsvisninger (Preview) kjører ikke migrasjoner. Gi dem en egen database,
  f.eks. en gren i Neon, så de ikke leser og endrer ekte data. Nye migrasjoner
  må kjøres mot den for hånd.
- Les SQL-filene i `drizzle/` før merge. De kjøres mot produksjon uten
  bekreftelse.
- Den gamle versjonen kjører til bygget er ferdig, så migrasjonen må fungere
  med begge versjonene. Del sletting og nye navn på kolonner over to utrullinger.

### Testdata

Testdataene ligger i `src/db/seed/`. Akkurat nå er det 20 fiktive spillere
med e-postadresser på `example.com`. Alle har passordet `squash123`, så du
kan logge inn som for eksempel `kari.nordmann@example.com`.
`ola.nordmann@example.com` er admin og kan også logge inn på `/admin/logg-inn`.

| Kommando           | Hva den gjør                                              |
| ------------------ | --------------------------------------------------------- |
| `npm run db:seed`  | Legger til testdata som mangler. Trygt å kjøre flere ganger |
| `npm run db:reset` | Tømmer **alle** tabeller og legger testdataene inn på nytt |

Begge kommandoene nekter å kjøre mot en database som ikke er lokal, og når
`NODE_ENV=production`. Testdata hører bare hjemme i utviklingsdatabasen.

For å starte helt fra bunnen, med tomt skjema og alt:

```bash
docker compose down -v    # sletter databasevolumet
npm run db:up && npm run db:migrate && npm run db:seed
```

## Innlogging

Spillere registrerer seg på `/registrer` og logger inn på `/logg-inn` med
e-post og passord.

- Passord hashes med scrypt (innebygd i Node) og lagres aldri i klartekst.
- Innloggingen er en økt i databasen. Cookien inneholder et tilfeldig
  token, og databasen lagrer bare SHA-256-hashen av det. Utlogging sletter
  økten.
- Øktene varer i 30 dager. Cookien er `httpOnly`, `sameSite=lax` og `secure`
  i produksjon.
- E-post lagres med små bokstaver, så `Ola@x.no` og `ola@x.no` er samme bruker.
- Koden ligger i `src/lib/auth/` og `src/app/actions/auth.ts`. Bruk
  `getCurrentPlayer()` for å hente innlogget spiller, og `requirePlayer()`
  på sider som krever innlogging.

Registreringen lagrer fornavn, etternavn, kjønn, mobil, e-post (brukes som
brukernavn), passord og nivå. Valgene for kjønn og nivå ligger i
`src/lib/player-options.ts`. Velger man «Kvinne», vises sjekkboksen «Ønsker å
spille dameliga (hvis nok spillere)» (se Dameliga under).

### Roller: operatør og admin

Hver spiller har én rolle (`players.role`):

| Rolle    | Kan                                                                  |
| -------- | -------------------------------------------------------------------- |
| Spiller  | Spillersidene                                                        |
| Operatør | Konsollen under `/admin`: spillere, ligarunder, resultater, avlysninger |
| Admin    | Alt operatøren kan, pluss å endre roller, se loggen (`/admin/logg`) og endre innstillingene (`/admin/innstillinger`) |

- Både operatører og admins logger inn på `/admin/logg-inn` med samme e-post
  og passord som ellers. Innloggingen er en egen økt (`admin_sessions`) med
  egen cookie, `admin_session`, som bare gjelder under `/admin` og varer i
  12 timer.
- Bare admin kan endre roller, og bare admin kan endre, deaktivere eller
  slette operatører og admins. Ingen kan fjerne sin egen rolle, og den siste
  admin-en kan ikke miste rollen eller slettes.
- Alt operatører og admins gjør i konsollen loggføres i `audit_log` med
  tidspunkt, hvem og hva (`src/lib/audit.ts`). Admin ser loggen under fanen
  «Logg» og kan filtrere per person. Øverst vises antall linjer, datamengde
  (summen av radene) og eldste linje, og admin kan slette linjer eldre enn
  1, 3 eller 6 måneder. Slettingen loggføres selv.
- Gi en rolle fra kommandolinjen (f.eks. den første admin-en):

  ```bash
  npm run admin -- ola@klubben.no              # admin
  npm run admin -- ola@klubben.no --operator   # operatør
  npm run admin -- ola@klubben.no --fjern      # vanlig spiller
  ```

- Bruk `requireOperator()` fra `src/lib/auth/admin-session.ts` i hver side og
  server action i konsollen, og `requireAdmin()` der bare admin skal slippe
  til. Layouten alene beskytter ikke.

### Påmelding

Innloggede spillere havner på `/pamelding` og melder seg på neste runde der.

- Neste runde er førstkommende torsdag i norsk tid, eller i dag hvis det er
  torsdag. Er den runden startet, blir neste torsdag neste runde.
- Runden lages første gang noen melder seg på. Finnes ingen sesong som dekker
  datoen, lages «Vår ÅÅÅÅ» (januar–juni) eller «Høst ÅÅÅÅ» (juli–desember).
- **Påmeldingsfrist** (Innstillinger, standard dagen før kl. 20:00). Når fristen
  har gått ut, gjelder påmeldingen runden uken etter. Runden der fristen har gått
  ut, vises over, og der kan spillerne fortsatt sette seg på venteliste eller ta
  en ledig plass (`findSignupRounds` i `src/lib/rounds.ts`).
- Spillere kan melde seg av helt til admin starter runden.
- Spillere på pause kan ikke melde seg på.
- Logikken ligger i `src/lib/rounds.ts` og `src/lib/dates.ts`.

### Spillersidene

Spillersidene er egne sider med egen adresse, vist som faner i headeren
(`src/components/player-tabs.tsx`). Nye sider legges til i `TABS` der.

| Fane          | Adresse          | Innhold                                                  |
| ------------- | ---------------- | -------------------------------------------------------- |
| Påmelding     | `/pamelding`     | Meld deg på eller av neste runde                         |
| Liga          | `/liga`          | Runden som er i gang. Vises bare når admin har startet en runde |
| Ranking       | `/ranking`       | Klubbens ranking for aktive spillere                     |
| Resultater    | `/resultater`    | Avsluttede runder med resultatliste og kamper            |
| Regler        | `/regler`        | Ligaens regler. Tallene hentes fra koden                 |
| Innstillinger | `/innstillinger` | Endre egen profil og bytte passord                       |

Passordbytte logger spilleren ut på alle andre enheter.

### Ligarunden (admin)

Fanen «Ligarunde» på `/admin/runde` styrer runden. Den har to underfaner:
«Spillere» (standard) med påmelding, venteliste, grupper og kamper, og
«Innstillinger» (`?fane=innstillinger`) med spilleform, kampformat, maks antall
deltakere, klokkeslett, påmeldingsfrist og «Avlys denne torsdagen».

- **Spilleform:** grupper (standard) eller American, se under. Kan endres til runden
  er startet.
- **Klokkeslett:** runden vises som «torsdag 22. oktober (18:30 – 20:00)» på
  forsiden, Påmelding, Liga og Ligarunde. Admin kan endre fra og til for runden
  med en valgfri melding til spillerne, som vises under datoen.
- **Påmeldingsfristen** kan endres for runden til den er startet.
- **Juniorer** kan bare være med i runder der «Tillat juniorer i denne runden» er krysset av
  (`rounds.allows_juniors`, av som standard). De tar vanlige plasser, men er ikke med i
  rankingen eller dameligaen. Valget kan endres til runden er startet, men ikke slås av
  mens juniorer er påmeldt.
- **Maks antall deltakere** kan endres for runden til den er startet. Øker
  antallet, rykker de første på ventelisten opp.
- **Før start:** påmeldte (opptil maks antall), venteliste og andre aktive spillere.
  Admin kan legge til spillere og fjerne dem som ikke møter. Neste på
  ventelisten rykker da opp.
- **Start runde** setter opp grupper og kamper. Spillerne sorteres etter
  ranking og deles i grupper på 3 og 4 (`src/lib/groups.ts`): 4 → [4],
  6 → [3, 3], 7 → [4, 3], 16 → [4, 4, 4, 4]. 5 spillere blir én gruppe på 5.
- **Kamper** (`src/lib/match-plan.ts`): i grupper på 3 spiller alle mot alle
  (1–2, 2–3, 1–3). I grupper på 4 spiller 1 mot 4 og 2 mot 3, deretter
  vinner mot vinner og taper mot taper. I gruppen på 5 fordeles spillerne
  etter slangeprinsippet i pulje A (1, 4, 5) og pulje B (2, 3). A spiller alle
  mot alle og B én kamp. Så spiller nr. 1 i A mot vinner av B om 1. plass, og
  nr. 2 i A mot taper av B om 3. plass. Nr. 3 i A blir nr. 5.
- **Edit** lar admin flytte, fjerne og legge til spillere i gruppene.
  Kampene i berørte grupper settes opp på nytt.
- **Restart runde** setter opp grupper og kamper på nytt fra påmeldingene.
- **Reset runde** setter runden tilbake til før «Start runde»: grupper, kamper
  og registrerte resultater slettes, og påmeldingen åpner igjen. Påmeldingene
  beholdes, også endringer gjort under Edit. Går ikke for en torsdag som har vært.
- **Avlys denne torsdagen** (før start) sletter runden og påmeldingene, og
  påmeldingen går videre til neste torsdag med liga. Admin kan skrive en
  melding til spillerne. Under «Torsdager uten liga» (nederst på Admin →
  Innstillinger, bare for admin) kan admin legge inn
  framtidige datoer uten liga, endre meldingen og fjerne avlysninger. En
  avlysning kan skjules for spillerne («Ikke vis for spillerne»); datoen
  hoppes likevel over. På påmeldingssiden vises
  avlyste torsdager før neste runde som en notis med meldingen, og senere
  avlysninger i en egen liste.
- **Avslutt runde** lager resultatlisten, oppdaterer rankingen og åpner
  påmeldingen til neste runde. Knappen er sperret til alle kampene har resultat.

### American

En runde kan spilles som American i stedet for i grupper. Reglene er ren logikk i
`src/lib/american.ts` (med tester), og databasedelen ligger i `src/lib/american-round.ts`.

- **Kamper** på 21 poeng til sammen. Poengene lagres i `matches.player1_games` og
  `player2_games`, og `matches.stage` er omgangen. Alle deltakerne er i én gruppe.
- **Omganger:** omgang 1 er øvre mot nedre halvdel av rankingen. Admin starter hver nye
  omgang, og da møtes naboene i tabellen, helst uten omkamper. Ved oddetall står én over.
- **Lengde:** et fast antall omganger (2–8), eller til tiden er ute. Da må en av spillerne
  eller admin trykke «Start kamp» før fristen (standard 10 minutter før runden slutter).
  Serverens klokke avgjør.
- **11 poeng** gis for å stå over, og til begge i en kamp som ikke ble spilt eller ikke ble
  spilt ferdig. Det lagres ikke på kampen, men regnes ut i tabellen.
- **Ranking:** admin må velge om resultatet skal påvirke rankingen (`rounds.affects_ranking`).
  Gjør det ikke det, endres ingen plasser, og runden låser ikke retting av tidligere runder.
  Dameligaens ranking endres aldri.
- **Trekk spiller** erstatter Edit etter start. Poengene beholdes, og det kan ikke angres.

### Innstillinger (admin)

Fanen «Innstillinger» på `/admin/innstillinger` vises bare for admin. Der
settes standardverdiene for ligaen (`league_settings`, lest med
`getLeagueSettings` i `src/lib/league-settings.ts`):

- **Maks antall deltakere** (4–64, standard 16), **kampformat** (best av 3 eller
  5 sett, standard 3) og **klokkeslett** (fra og til, standard 18:30–20:00).

Verdiene gjelder runder som lages etter at innstillingene er lagret. En runde
som allerede finnes, endres under Ligarunde.

- **Påmeldingsfrist:** antall dager før runden (samme dag til 6 dager før) og
  klokkeslett, standard dagen før kl. 20:00.

Før noe er lagret, gjelder standardene i koden. Forsiden og Regler viser
tallene fra innstillingene.

### Resultatliste og ranking

Når runden avsluttes (`src/lib/standings.ts` og `src/lib/round-results.ts`):

1. **Plass i gruppen.** Grupper på 4: vinner og taper av vinnerkampen (kamp 3),
   så vinner og taper av taperkampen (kamp 4). Grupper på 3: flest seire, så
   settdifferanse, vunne sett, innbyrdes oppgjør og ranking før runden.
2. **Resultatliste.** Gruppene settes etter hverandre, men vinneren av hver
   gruppe bytter plass med sistemann i gruppen over: G1 [a1, a2, a3, a4] og
   G2 [b1, b2, b3] gir a1, a2, a3, b1, a4, b2, b3.
3. **Ranking.** Spillere som ikke var med, rykker 2 plasser ned. Plassene som
   blir igjen, fordeles på deltakerne i resultatlistens rekkefølge.

Avsluttede runder vises under fanen «Resultater» for både spillere
(`/resultater`) og admin (`/admin/resultater`).

**Rette resultater etterpå.** På admin-siden for en avsluttet runde kan admin
registrere og rette resultater. Resultatlisten og rankingen regnes da ut på
nytt fra rankingen før runden (`round_ranking_snapshots`), så utregningen gir
samme svar uansett hvor mange ganger den gjøres. Det går bare for den sist
avsluttede runden som påvirker rankingen, og ikke mens en slik runde er i gang. Runder som ble
avsluttet før rankingen ble lagret, bruker dagens ranking som utgangspunkt.

Mens en runde er i gang, havner spillerne på `/liga` etter innlogging og ser
gruppen og kampene sine der.

### Resultater

Admin velger kampformat per runde under Ligarunde: best av 3 sett (standard)
eller best av 5. Resultatet er antall vunne sett, f.eks. 2–1 (`src/lib/score.ts`).
Formatet låses når første resultat er registrert.

- Spilleren registrerer resultat for egne kamper under «Dine kamper» på
  `/liga`. Resultatet venter da på at motspilleren bekrefter.
- Motspilleren kan bekrefte eller rette. Retter motspilleren, må den første
  spilleren bekrefte. Et bekreftet resultat kan bare endres av admin.
- Admin ser alle kampene på `/admin/runde` og kan registrere eller endre
  resultater. Det admin registrerer er bekreftet med en gang.
- I grupper på 4 fylles vinner og taper fra kamp 1 og 2 inn i kamp 3 og 4 så
  snart resultatet er registrert. Endres et resultat slik at en senere kamp får
  andre spillere, nullstilles resultatet i den kampen
  (`src/lib/match-results.ts`).
- Restart og endringer i gruppene under Edit setter opp kampene på nytt, og
  registrerte resultater i de berørte gruppene slettes.

### Ranking

`players.ranking` er spillerens plass i klubben, der 1 er best. Knappen
«Oppdater ranking» på `/admin` (`buildRanking` i `src/lib/ranking.ts`):

1. Spillere som allerede har ranking beholder rekkefølgen sin, og hull tettes.
2. Aktive spillere uten ranking legges under, sortert på nivå: proff,
   erfaren, medium, nybegynner, og til slutt de uten nivå. Innen hvert nivå
   er rekkefølgen tilfeldig.
3. Inaktive spillere tas ut av rankingen.

Første gang, når ingen har ranking, blir hele rankingen altså laget ut fra nivå.

**Endre rankingen for hånd.** Fanen «Ranking» på `/admin/ranking` viser aktive
spillere med plass. Operatører og admins kan dra spillerne opp og ned med
håndtaket (virker også på mobil), bruke pilknappene, eller piltastene når
håndtaket har fokus. Ingenting lagres før man trykker **Publiser**; **Angre**
går tilbake til rankingen slik den er publisert. Publiseringen avvises hvis
rankingen er endret siden siden ble åpnet (f.eks. av en annen operatør eller
fordi en runde ble avsluttet), og endringen loggføres. Merk at retting av
resultater i den sist avsluttede runden regner rankingen ut på nytt og
overskriver manuelle endringer gjort etter den runden.

### Dameliga

Kvinner kan krysse av for «Ønsker å spille dameliga (hvis nok spillere)» ved
registrering, under Innstillinger, eller admin kan gjøre det i spillerskjemaet.
Sjekkboksen vises bare når kjønn er «Kvinne», og lagres bare for kvinner
(`players.wants_womens_league`). Logikken ligger i `src/lib/leagues.ts`.

- **To rankinger.** `players.ranking` er «Alle», der alle aktive spillere er med.
  `players.women_ranking` er dameligaens ranking, for aktive kvinner som har krysset av.
  Den holdes automatisk i takt med hvem som er med (`syncWomenRanking` i
  `src/lib/women-ranking.ts`): de som har plass, beholder rekkefølgen, nye legges nederst
  i samme innbyrdes rekkefølge som i «Alle».
- **Gruppene.** Når runden startes og minst 3 av deltakerne er med i dameligaen, får de
  egne damegrupper (`round_groups.league = 'women'`), sortert etter dameligaens ranking.
  Resten spiller i «Alle». Med dameliga holder 3 spillere i hver liga (én gruppe på 3).
  Blir det 1 eller 2 igjen i «Alle», spiller alle i «Alle» som før. Damegruppene
  nummereres for seg («Damegruppe 1»), og admin kan flytte spillere mellom alle gruppene
  under Edit.
- **Ranking etter runden.** Hver liga får sin egen resultatliste og ranking etter de
  vanlige reglene. Kvinnene som spilte i damegruppene, beholder nøyaktig plassen sin i
  «Alle» (`newRankingKeeping` i `src/lib/standings.ts`); de andre fordeles rundt dem.
  Dameligaens ranking endres bare i runder med damegrupper, og da rykker medlemmer som
  ikke var med, 2 plasser ned der.
- **Visning.** Fanen «Ranking» har underfanene «Alle» og «Kvinner» (`?liga=kvinner`), både
  for spillere og på `/admin/ranking`, der begge kan endres for hånd. Underfanen vises for
  spillere når noen er med i dameligaen.

Prosjektet bruker Cache Components, så komponenter som leser innloggingen
må ligge inni `<Suspense>`.

## Nyttige kommandoer

| Kommando        | Hva den gjør                         |
| --------------- | ------------------------------------ |
| `npm run dev`   | Starter utviklingsserveren           |
| `npm run build` | Bygger appen for produksjon          |
| `npm run start` | Kjører den bygde appen               |
| `npm run lint`  | Sjekker koden med ESLint             |

## Struktur

- `src/app/(site)/` – sidene spillerne bruker
- `src/app/admin/` – admin-sidene, med egen header
- `src/db/` – databasetilkobling og datamodell
- `drizzle/` – databasemigrasjoner
- `public/` – statiske filer som bilder og ikoner
