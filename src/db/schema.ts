import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { LEAGUES } from "../lib/leagues";
import { GENDERS, LEVELS } from "../lib/player-options";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const playerGender = pgEnum("player_gender", GENDERS);
export const playerLevel = pgEnum("player_level", LEVELS);

/**
 * Roller: spiller, operatør (driver konsollen under /admin: spillere, ligarunder, resultater)
 * og admin (alt operatøren kan, pluss å endre roller og se loggen over operatørenes handlinger).
 */
export const playerRole = pgEnum("player_role", ["player", "operator", "admin"]);

/**
 * Ligaene en gruppe, resultatliste eller ranking hører til: «Alle» (open) og dameligaen (women).
 * Se src/lib/leagues.ts.
 */
export const league = pgEnum("league", LEAGUES);

/** Spillere i klubben. Beholdes på tvers av sesonger. */
export const players = pgTable("players", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").unique(),
  phone: text("phone"),
  /** Null for spillere som er lagt inn før feltet fantes. */
  gender: playerGender("gender"),
  /** Spillerens egen vurdering av nivået sitt. */
  level: playerLevel("level"),
  /** Plass i klubbens ranking, 1 er best. Null for spillere som ikke er rangert ennå. */
  ranking: integer("ranking"),
  /**
   * Kvinner som vil spille dameliga når det er nok påmeldte (minst 3). Lagres bare som true
   * for spillere med kjønn kvinne.
   */
  wantsWomensLeague: boolean("wants_womens_league").notNull().default(false),
  /**
   * Plass i dameligaens ranking, 1 er best. Satt for alle aktive kvinner som vil spille
   * dameliga, ellers null. Holdes oppdatert av syncWomenRanking i src/lib/women-ranking.ts.
   */
  womenRanking: integer("women_ranking"),
  /**
   * Juniorer er ikke med i rankingene og kan bare være med i runder der admin har åpnet for det.
   * Bare admin og operatører setter dette.
   */
  isJunior: boolean("is_junior").notNull().default(false),
  /** scrypt-hash av passordet. Null for spillere som ikke har opprettet innlogging. */
  passwordHash: text("password_hash"),
  /** Se playerRole. Bare admin kan endre roller. */
  role: playerRole("role").notNull().default("player"),
  active: boolean("active").notNull().default(true),
  /**
   * Om operatøren har sjekket at spilleren er medlem i klubben. Starter som false,
   * så spillere som ikke er sjekket ennå, vises som «ikke medlem».
   */
  isMember: boolean("is_member").notNull().default(false),
  /**
   * Satt når admin har slettet spilleren. Personopplysningene er da fjernet og navnet
   * er «Tidligere spiller», men raden beholdes så kamper og resultatlister henger sammen.
   */
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps,
});

/**
 * Logg over hva operatører og admins har gjort i konsollen, så feil bruk kan spores.
 * Navnet lagres også som tekst, så loggen er lesbar selv om spilleren slettes senere.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    createdAt: timestamps.createdAt,
    actorId: integer("actor_id").references(() => players.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    /** Kort nøkkel for hva som ble gjort, f.eks. "runde.startet". */
    action: text("action").notNull(),
    /** Beskrivelse for mennesker, f.eks. «Startet runde 22. oktober med 12 spillere». */
    description: text("description").notNull(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt), index("audit_log_actor_idx").on(t.actorId)],
);

/**
 * Melding og oppdateringstidspunkt for rankingen. Alltid én rad (id 1), laget første gang
 * rankingen endres eller en melding lagres.
 */
export const rankingInfo = pgTable(
  "ranking_info",
  {
    id: integer("id").primaryKey().default(1),
    /** Melding fra admin som vises under rankingen. Null når det ikke er noen. */
    message: text("message"),
    /** Når rekkefølgen i rankingen sist ble endret. */
    rankingUpdatedAt: timestamp("ranking_updated_at", { withTimezone: true }),
    /** Når rekkefølgen i dameligaens ranking sist ble endret. */
    womenRankingUpdatedAt: timestamp("women_ranking_updated_at", { withTimezone: true }),
  },
  (t) => [check("ranking_info_single_row_check", sql`${t.id} = 1`)],
);

/**
 * Standardverdier for ligaen som admin setter under Innstillinger. Alltid én rad (id 1),
 * laget første gang innstillingene lagres. Før det gjelder standardene i koden.
 */
export const leagueSettings = pgTable(
  "league_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** Plassene nye runder får. */
    maxPlayers: smallint("max_players").notNull().default(16),
    /** Kampformatet nye runder får. */
    bestOf: smallint("best_of").notNull().default(3),
    /** Klokkeslettet nye runder får, i norsk tid. */
    startsAt: time("starts_at").notNull().default("18:30"),
    endsAt: time("ends_at").notNull().default("20:00"),
    /** Påmeldingsfristen nye runder får: så mange dager før, kl. signupDeadlineTime. */
    signupDeadlineDays: smallint("signup_deadline_days").notNull().default(1),
    signupDeadlineTime: time("signup_deadline_time").notNull().default("20:00"),
    /** Hvor mange plasser en spiller høyst kan rykke opp i rankingen etter en runde. */
    maxRankingRise: smallint("max_ranking_rise").notNull().default(5),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("league_settings_single_row_check", sql`${t.id} = 1`),
    check("league_settings_max_players_check", sql`${t.maxPlayers} BETWEEN 4 AND 64`),
    check("league_settings_best_of_check", sql`${t.bestOf} IN (3, 5)`),
    check("league_settings_time_check", sql`${t.startsAt} < ${t.endsAt}`),
    check("league_settings_deadline_days_check", sql`${t.signupDeadlineDays} BETWEEN 0 AND 6`),
    check("league_settings_max_ranking_rise_check", sql`${t.maxRankingRise} BETWEEN 1 AND 50`),
  ],
);

/**
 * Innloggingsøkter. Id-en er en SHA-256-hash av tokenet i cookien,
 * så en lekket database ikke kan brukes til å kapre økter.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("sessions_player_idx").on(t.playerId)],
);

/**
 * Admin-økter. Adskilt fra `sessions` med egen cookie, så en vanlig
 * spillerinnlogging aldri gir tilgang til konsollen, selv for operatører og admins.
 */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: text("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("admin_sessions_player_idx").on(t.playerId)],
);

/** En sesong av torsdagsligaen, f.eks. «Høst 2026». */
export const seasons = pgTable(
  "seasons",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull().unique(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    ...timestamps,
  },
  (t) => [
    check("seasons_dates_check", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`),
  ],
);

/** Divisjoner innenfor en sesong. Nivå 1 er øverste divisjon. */
export const divisions = pgTable(
  "divisions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    level: smallint("level").notNull(),
    ...timestamps,
  },
  (t) => [
    unique("divisions_season_level_unique").on(t.seasonId, t.level),
    // Trengs for den sammensatte fremmednøkkelen fra division_players.
    unique("divisions_id_season_unique").on(t.id, t.seasonId),
    check("divisions_level_check", sql`${t.level} >= 1`),
  ],
);

/**
 * Hvilken divisjon en spiller tilhører i en sesong.
 * En spiller kan bare være i én divisjon per sesong.
 */
export const divisionPlayers = pgTable(
  "division_players",
  {
    seasonId: integer("season_id").notNull(),
    divisionId: integer("division_id").notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "restrict" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.divisionId, t.playerId] }),
    unique("division_players_season_player_unique").on(t.seasonId, t.playerId),
    foreignKey({
      name: "division_players_division_fk",
      columns: [t.divisionId, t.seasonId],
      foreignColumns: [divisions.id, divisions.seasonId],
    }).onDelete("cascade"),
  ],
);

/**
 * Torsdager uten ligaspill, f.eks. ferier. Neste runde hopper over disse datoene.
 * Avlyses en runde med påmeldinger, slettes runden og påmeldingene.
 */
export const cancelledDates = pgTable(
  "cancelled_dates",
  {
    date: date("date").primaryKey(),
    reason: text("reason"),
    /** Skjult for spillerne. Datoen hoppes likevel over når neste runde finnes. */
    hidden: boolean("hidden").notNull().default(false),
    createdAt: timestamps.createdAt,
  },
  (t) => [check("cancelled_dates_thursday_check", sql`extract(isodow from ${t.date}) = 4`)],
);

export const roundStatus = pgEnum("round_status", [
  "open", // påmeldingen er åpen
  "started", // admin har startet runden, grupper og kamper er satt opp
  "finished", // alle kamper er ferdig registrert
]);

/** Spilleformen i en runde: grupper (vanlig liga) eller American (se src/lib/american.ts). */
export const roundFormat = pgEnum("round_format", ["groups", "american"]);

/** En kampkveld (torsdag) i en sesong. */
export const rounds = pgTable(
  "rounds",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    number: smallint("number").notNull(),
    playedOn: date("played_on").notNull(),
    status: roundStatus("status").notNull().default("open"),
    format: roundFormat("format").notNull().default("groups"),
    /** Antall omganger i American når runden ikke spilles til tiden er ute. */
    americanStages: smallint("american_stages").notNull().default(4),
    /**
     * American til tiden er ute: siste kampstart, i minutter før `endsAt`.
     * Null betyr fast antall omganger (`americanStages`).
     */
    americanLastStartMinutes: smallint("american_last_start_minutes"),
    /** Om resultatet endrer rankingen. Kan bare slås av i American. */
    affectsRanking: boolean("affects_ranking").notNull().default(true),
    /** Om juniorer kan være med i runden. De er fortsatt ikke med i rankingen. */
    allowsJuniors: boolean("allows_juniors").notNull().default(false),
    /** Kampformat: best av 3 eller best av 5 sett. */
    bestOf: smallint("best_of").notNull().default(3),
    /** Plasser i runden. De som melder seg på etter dette, står på venteliste. */
    maxPlayers: smallint("max_players").notNull().default(16),
    /** Når ligaen spilles denne torsdagen, i norsk tid. */
    startsAt: time("starts_at").notNull().default("18:30"),
    endsAt: time("ends_at").notNull().default("20:00"),
    /** Valgfri melding til spillerne om tidspunktet, f.eks. hvorfor det er endret. */
    timeNote: text("time_note"),
    /** Påmeldingsfristen: så mange dager før runden, kl. signupDeadlineTime i norsk tid. */
    signupDeadlineDays: smallint("signup_deadline_days").notNull().default(1),
    signupDeadlineTime: time("signup_deadline_time").notNull().default("20:00"),
    ...timestamps,
  },
  (t) => [
    unique("rounds_season_number_unique").on(t.seasonId, t.number),
    unique("rounds_season_date_unique").on(t.seasonId, t.playedOn),
    check("rounds_best_of_check", sql`${t.bestOf} IN (3, 5)`),
    check("rounds_time_check", sql`${t.startsAt} < ${t.endsAt}`),
    check("rounds_max_players_check", sql`${t.maxPlayers} BETWEEN 4 AND 64`),
    check("rounds_deadline_days_check", sql`${t.signupDeadlineDays} BETWEEN 0 AND 6`),
    check("rounds_american_stages_check", sql`${t.americanStages} BETWEEN 2 AND 8`),
    check("rounds_american_last_start_check", sql`${t.americanLastStartMinutes} BETWEEN 1 AND 60`),
    check("rounds_affects_ranking_check", sql`${t.affectsRanking} OR ${t.format} = 'american'`),
  ],
);

/**
 * Hvem som har meldt seg på en runde. Spillere melder seg på selv,
 * og admin kan legge til eller fjerne spillere ved oppmøte.
 */
export const roundSignups = pgTable(
  "round_signups",
  {
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.roundId, t.playerId] }),
    index("round_signups_player_idx").on(t.playerId),
  ],
);

export const matchStatus = pgEnum("match_status", [
  "scheduled", // satt opp, ikke spilt
  "played", // spilt, resultat registrert
  "walkover", // en spiller stilte ikke
  "cancelled", // avlyst
]);

/**
 * Gruppene i en runde. Gruppe 1 er øverst (best rangerte spillere). Damegruppene nummereres
 * for seg, så en runde kan ha både gruppe 1 og damegruppe 1.
 */
export const roundGroups = pgTable(
  "round_groups",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    league: league("league").notNull().default("open"),
    number: smallint("number").notNull(),
  },
  (t) => [
    unique("round_groups_round_league_number_unique").on(t.roundId, t.league, t.number),
    // Trengs for den sammensatte fremmednøkkelen fra round_group_players.
    unique("round_groups_id_round_unique").on(t.id, t.roundId),
    check("round_groups_number_check", sql`${t.number} >= 1`),
  ],
);

/**
 * Hvilken gruppe en spiller er i. En spiller kan bare være i én gruppe per runde.
 * I American er alle deltakerne i én gruppe (open, nummer 1).
 */
export const roundGroupPlayers = pgTable(
  "round_group_players",
  {
    roundId: integer("round_id").notNull(),
    groupId: integer("group_id").notNull(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** American: omgangen spilleren trakk seg i. Spilleren settes ikke opp etter den. Ellers null. */
    withdrawnStage: smallint("withdrawn_stage"),
  },
  (t) => [
    primaryKey({ columns: [t.groupId, t.playerId] }),
    check("round_group_players_withdrawn_stage_check", sql`${t.withdrawnStage} >= 1`),
    unique("round_group_players_round_player_unique").on(t.roundId, t.playerId),
    foreignKey({
      name: "round_group_players_group_fk",
      columns: [t.groupId, t.roundId],
      foreignColumns: [roundGroups.id, roundGroups.roundId],
    }).onDelete("cascade"),
  ],
);

/**
 * Resultatlisten for en avsluttet runde: én rad per deltaker, i endelig rekkefølge
 * på tvers av gruppene, med ranking før og etter runden. Dameligaen har sin egen liste
 * (league = women), og rankingen der er dameligaens ranking.
 */
export const roundResults = pgTable(
  "round_results",
  {
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    league: league("league").notNull().default("open"),
    /** Plass i resultatlisten for ligaen, fra 1. */
    position: smallint("position").notNull(),
    groupNumber: smallint("group_number").notNull(),
    /** Plass i egen gruppe, fra 1. */
    groupPosition: smallint("group_position").notNull(),
    wins: smallint("wins").notNull(),
    losses: smallint("losses").notNull(),
    setsWon: smallint("sets_won").notNull(),
    setsLost: smallint("sets_lost").notNull(),
    /** American: poeng til sammen, også for å stå over og for kamper som ikke ble spilt. Ellers null. */
    points: smallint("points"),
    rankingBefore: integer("ranking_before"),
    rankingAfter: integer("ranking_after"),
  },
  (t) => [
    primaryKey({ columns: [t.roundId, t.playerId] }),
    unique("round_results_round_league_position_unique").on(t.roundId, t.league, t.position),
  ],
);

/**
 * Rankingen slik den var før runden, for alle aktive rangerte spillere, både i «Alle» og i
 * dameligaen. Lagres når runden avsluttes, så resultatlisten og ny ranking kan regnes ut
 * på nytt hvis et resultat rettes.
 */
export const roundRankingSnapshots = pgTable(
  "round_ranking_snapshots",
  {
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    league: league("league").notNull().default("open"),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    ranking: integer("ranking").notNull(),
  },
  (t) => [primaryKey({ columns: [t.roundId, t.league, t.playerId] })],
);

/** Om en spiller i en kamp er vinneren eller taperen fra en tidligere kamp. */
export const matchSourceResult = pgEnum("match_source_result", ["winner", "loser"]);

/**
 * En kamp i en gruppe på en kampkveld. I grupper på 4 avhenger de to siste kampene
 * av resultatene i de to første (vinner mot vinner, taper mot taper). Da er spilleren
 * null til resultatet finnes, og `playerXSourceMatchId`/`playerXSourceResult` sier
 * hvor spilleren kommer fra.
 */
export const matches = pgTable(
  "matches",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    roundId: integer("round_id")
      .notNull()
      .references(() => rounds.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => roundGroups.id, { onDelete: "cascade" }),
    /** Rekkefølgen kampene spilles i innenfor gruppen, fra 1. */
    number: smallint("number").notNull(),
    /** Omgangen i American, fra 1. Null i grupperunder. */
    stage: smallint("stage"),
    player1Id: integer("player1_id").references(() => players.id, { onDelete: "restrict" }),
    player2Id: integer("player2_id").references(() => players.id, { onDelete: "restrict" }),
    player1SourceMatchId: integer("player1_source_match_id").references(
      (): AnyPgColumn => matches.id,
      { onDelete: "cascade" },
    ),
    player1SourceResult: matchSourceResult("player1_source_result"),
    player2SourceMatchId: integer("player2_source_match_id").references(
      (): AnyPgColumn => matches.id,
      { onDelete: "cascade" },
    ),
    player2SourceResult: matchSourceResult("player2_source_result"),
    /** I 5-grupper: hvilken pulje kampen hører til ("A" eller "B"). Null ellers. */
    pool: text("pool"),
    /**
     * I 5-grupper: spilleren er nr. 1 eller 2 i pulje A i samme gruppe.
     * Fylles inn når alle kampene i pulje A har resultat.
     */
    player1SourcePoolRank: smallint("player1_source_pool_rank"),
    player2SourcePoolRank: smallint("player2_source_pool_rank"),
    court: smallint("court"),
    status: matchStatus("status").notNull().default("scheduled"),
    winnerId: integer("winner_id").references(() => players.id, { onDelete: "restrict" }),
    /**
     * American til tiden er ute: når kampen ble startet, og av hvem (spiller eller admin).
     * Null når kampen ikke er startet, og i alle andre runder.
     */
    startedAt: timestamp("started_at", { withTimezone: true }),
    startedById: integer("started_by_id").references(() => players.id, { onDelete: "set null" }),
    /**
     * Vunne game for hver spiller, f.eks. 3 og 1. I American (`stage` er satt) er dette poeng
     * i stedet, f.eks. 13 og 8. Null før resultatet er registrert.
     */
    player1Games: smallint("player1_games"),
    player2Games: smallint("player2_games"),
    /** Hvem som sist registrerte resultatet (spiller eller admin). */
    reportedById: integer("reported_by_id").references(() => players.id, { onDelete: "set null" }),
    reportedAt: timestamp("reported_at", { withTimezone: true }),
    /**
     * Satt når resultatet er bekreftet, av motspilleren eller av en admin.
     * Et spilt resultat uten bekreftelse venter på motspilleren.
     */
    confirmedById: integer("confirmed_by_id").references(() => players.id, { onDelete: "set null" }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("matches_round_idx").on(t.roundId),
    check(
      "matches_games_check",
      sql`(${t.player1Games} IS NULL) = (${t.player2Games} IS NULL)
        AND (${t.player1Games} IS NULL
          OR (${t.stage} IS NULL AND ${t.player1Games} BETWEEN 0 AND 3
            AND ${t.player2Games} BETWEEN 0 AND 3 AND ${t.player1Games} <> ${t.player2Games})
          OR (${t.stage} IS NOT NULL AND ${t.player1Games} BETWEEN 0 AND 21
            AND ${t.player2Games} BETWEEN 0 AND 21 AND ${t.player1Games} + ${t.player2Games} = 21))`,
    ),
    check("matches_stage_check", sql`${t.stage} >= 1`),
    check(
      "matches_played_games_check",
      sql`${t.status} <> 'played' OR ${t.player1Games} IS NOT NULL`,
    ),
    index("matches_group_idx").on(t.groupId),
    unique("matches_group_number_unique").on(t.groupId, t.number),
    check("matches_distinct_players_check", sql`${t.player1Id} <> ${t.player2Id}`),
    // Hver spillerplass har enten en spiller eller en kilde (eller begge, når kilden er avgjort).
    check(
      "matches_player1_known_check",
      sql`${t.player1Id} IS NOT NULL OR ${t.player1SourceMatchId} IS NOT NULL OR ${t.player1SourcePoolRank} IS NOT NULL`,
    ),
    check(
      "matches_player2_known_check",
      sql`${t.player2Id} IS NOT NULL OR ${t.player2SourceMatchId} IS NOT NULL OR ${t.player2SourcePoolRank} IS NOT NULL`,
    ),
    check("matches_pool_check", sql`${t.pool} IS NULL OR ${t.pool} IN ('A', 'B')`),
    check(
      "matches_pool_rank_check",
      sql`(${t.player1SourcePoolRank} IS NULL OR ${t.player1SourcePoolRank} IN (1, 2))
        AND (${t.player2SourcePoolRank} IS NULL OR ${t.player2SourcePoolRank} IN (1, 2))`,
    ),
    check(
      "matches_winner_check",
      sql`${t.winnerId} IS NULL OR ${t.winnerId} IN (${t.player1Id}, ${t.player2Id})`,
    ),
    check(
      "matches_winner_status_check",
      sql`(${t.status} IN ('played', 'walkover')) = (${t.winnerId} IS NOT NULL)`,
    ),
  ],
);

/** Poeng per game i en kamp (best av fem, til 11). */
export const matchGames = pgTable(
  "match_games",
  {
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    gameNumber: smallint("game_number").notNull(),
    player1Points: smallint("player1_points").notNull(),
    player2Points: smallint("player2_points").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.gameNumber] }),
    check("match_games_number_check", sql`${t.gameNumber} BETWEEN 1 AND 5`),
    check(
      "match_games_points_check",
      sql`${t.player1Points} >= 0 AND ${t.player2Points} >= 0 AND ${t.player1Points} <> ${t.player2Points}`,
    ),
  ],
);
