import "server-only";

import { and, asc, desc, eq, gte, isNull, lte, max, or, sql } from "drizzle-orm";

import { db, schema } from "@/db";
import { addDays, osloNow, osloToday, seasonFor, signupDeadline, thursdayOnOrAfter } from "@/lib/dates";
import { getLeagueSettings } from "@/lib/league-settings";
import { groupLabel, type League } from "@/lib/leagues";

type Db = typeof db;
type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Neste runde spillerne kan melde seg på: førstkommende torsdag (i dag, hvis det er torsdag),
 * men ikke torsdager uten liga, og ikke en runde admin allerede har startet eller avsluttet.
 * `round` er null hvis ingen har meldt seg på ennå, for runden lages først ved første påmelding.
 */
export async function findNextRound(now: Date = new Date()) {
  return findOpenRoundFrom(thursdayOnOrAfter(osloToday(now)));
}

/** Første torsdag fra og med `from` som har liga og ikke er startet eller avsluttet. */
async function findOpenRoundFrom(from: string) {
  const cancelled = new Set(
    (
      await db
        .select({ date: schema.cancelledDates.date })
        .from(schema.cancelledDates)
        .where(gte(schema.cancelledDates.date, from))
    ).map((c) => c.date),
  );

  // To år fram er langt mer enn nok, selv med mange avlyste torsdager.
  let date = from;
  for (let i = 0; i < 104; i++, date = addDays(date, 7)) {
    if (cancelled.has(date)) continue;
    const [round] = await db
      .select({
        id: schema.rounds.id,
        number: schema.rounds.number,
        status: schema.rounds.status,
        bestOf: schema.rounds.bestOf,
        format: schema.rounds.format,
        americanStages: schema.rounds.americanStages,
        americanLastStartMinutes: schema.rounds.americanLastStartMinutes,
        affectsRanking: schema.rounds.affectsRanking,
        allowsJuniors: schema.rounds.allowsJuniors,
        maxPlayers: schema.rounds.maxPlayers,
        startsAt: schema.rounds.startsAt,
        endsAt: schema.rounds.endsAt,
        timeNote: schema.rounds.timeNote,
        signupDeadlineDays: schema.rounds.signupDeadlineDays,
        signupDeadlineTime: schema.rounds.signupDeadlineTime,
      })
      .from(schema.rounds)
      .where(eq(schema.rounds.playedOn, date))
      .limit(1);
    if (!round || round.status === "open") return { date, round: round ?? null };
  }
  throw new Error("Fant ingen torsdag med liga de neste to årene.");
}

/**
 * Rundene spillerne kan melde seg på. `current` er neste runde (se findNextRound). Har
 * påmeldingsfristen for den gått ut, er `next` runden etter, og påmeldingen gjelder den.
 * På `current` kan spillerne da fortsatt ta en ledig plass eller sette seg på venteliste.
 */
export async function findSignupRounds(now: Date = new Date()) {
  const [current, settings] = await Promise.all([findNextRound(now), getLeagueSettings()]);
  const deadline = roundDeadline(current, settings);
  const next = osloNow(now) >= deadline.at ? await findOpenRoundFrom(addDays(current.date, 7)) : null;
  return { current, deadline, next, settings };
}

type DeadlineFields = { signupDeadlineDays: number; signupDeadlineTime: string };

/** Påmeldingsfristen for runden, eller fra Innstillinger hvis runden ikke er opprettet ennå. */
export function roundDeadline(
  { date, round }: { date: string; round: DeadlineFields | null },
  settings: DeadlineFields,
) {
  const { signupDeadlineDays, signupDeadlineTime } = round ?? settings;
  return signupDeadline(date, signupDeadlineDays, signupDeadlineTime);
}

/**
 * Kommende torsdager uten liga, fra i dag og framover. Spillerne ser bare de som ikke er
 * skjult; admin ser alle med `includeHidden`.
 */
export async function getUpcomingCancellations({ includeHidden = false } = {}) {
  const rows = await db
    .select({
      date: schema.cancelledDates.date,
      reason: schema.cancelledDates.reason,
      hidden: schema.cancelledDates.hidden,
    })
    .from(schema.cancelledDates)
    .where(gte(schema.cancelledDates.date, osloToday()))
    .orderBy(asc(schema.cancelledDates.date));
  return includeHidden ? rows : rows.filter((r) => !r.hidden);
}

/**
 * Runden admin har startet, og som ikke er ferdig ennå. Er det flere, den nyeste.
 * Liga-fanen vises bare når denne finnes.
 */
export async function findStartedRound() {
  const [round] = await db
    .select({
      id: schema.rounds.id,
      number: schema.rounds.number,
      playedOn: schema.rounds.playedOn,
      bestOf: schema.rounds.bestOf,
      format: schema.rounds.format,
      americanStages: schema.rounds.americanStages,
      americanLastStartMinutes: schema.rounds.americanLastStartMinutes,
      affectsRanking: schema.rounds.affectsRanking,
      allowsJuniors: schema.rounds.allowsJuniors,
      maxPlayers: schema.rounds.maxPlayers,
      startsAt: schema.rounds.startsAt,
      endsAt: schema.rounds.endsAt,
      timeNote: schema.rounds.timeNote,
      signupDeadlineDays: schema.rounds.signupDeadlineDays,
      signupDeadlineTime: schema.rounds.signupDeadlineTime,
    })
    .from(schema.rounds)
    .where(eq(schema.rounds.status, "started"))
    .orderBy(desc(schema.rounds.playedOn))
    .limit(1);
  return round ?? null;
}

/** Første side etter innlogging: Liga når en runde er i gang, ellers påmeldingen. */
export async function playerHomePath() {
  return (await findStartedRound()) ? "/liga" : "/pamelding";
}

/** Sesongen som dekker datoen. Finnes ingen, lages «Vår ÅÅÅÅ» eller «Høst ÅÅÅÅ». */
async function ensureSeason(tx: Transaction, date: string) {
  const [existing] = await tx
    .select({ id: schema.seasons.id })
    .from(schema.seasons)
    .where(
      and(
        lte(schema.seasons.startsOn, date),
        or(isNull(schema.seasons.endsOn), gte(schema.seasons.endsOn, date)),
      ),
    )
    .orderBy(asc(schema.seasons.startsOn))
    .limit(1);
  if (existing) return existing.id;

  const season = seasonFor(date);
  await tx.insert(schema.seasons).values(season).onConflictDoNothing({ target: schema.seasons.name });
  const [created] = await tx
    .select({ id: schema.seasons.id })
    .from(schema.seasons)
    .where(eq(schema.seasons.name, season.name));
  return created.id;
}

/**
 * Runden på datoen. Lages hvis den ikke finnes, med neste rundenummer i sesongen og
 * maks antall spillere, kampformatet, klokkeslettet og påmeldingsfristen fra Innstillinger.
 * Tåler at to spillere melder seg på samtidig: den ene lager runden, den andre finner den.
 */
export async function ensureRound(tx: Transaction, date: string) {
  const seasonId = await ensureSeason(tx, date);

  const [existing] = await tx
    .select({ id: schema.rounds.id, status: schema.rounds.status })
    .from(schema.rounds)
    .where(and(eq(schema.rounds.seasonId, seasonId), eq(schema.rounds.playedOn, date)));
  if (existing) return existing;

  const [{ last }] = await tx
    .select({ last: max(schema.rounds.number) })
    .from(schema.rounds)
    .where(eq(schema.rounds.seasonId, seasonId));
  const { maxPlayers, bestOf, startsAt, endsAt, signupDeadlineDays, signupDeadlineTime } =
    await getLeagueSettings(tx);
  const [created] = await tx
    .insert(schema.rounds)
    .values({
      seasonId,
      number: (last ?? 0) + 1,
      playedOn: date,
      maxPlayers,
      bestOf,
      startsAt,
      endsAt,
      signupDeadlineDays,
      signupDeadlineTime,
    })
    .onConflictDoNothing()
    .returning({ id: schema.rounds.id, status: schema.rounds.status });
  if (created) return created;

  // En annen forespørsel rakk å lage runden først.
  const [raced] = await tx
    .select({ id: schema.rounds.id, status: schema.rounds.status })
    .from(schema.rounds)
    .where(and(eq(schema.rounds.seasonId, seasonId), eq(schema.rounds.playedOn, date)));
  if (!raced) throw new Error(`Kunne ikke opprette runde for ${date}.`);
  return raced;
}

/**
 * Om spilleren er junior og runden ikke er åpen for juniorer. Låser runden (delt), så den ikke
 * kan stenges for juniorer mens spilleren meldes på.
 */
export async function isBlockedJunior(tx: Transaction, roundId: number, playerId: number) {
  const [player] = await tx
    .select({ isJunior: schema.players.isJunior })
    .from(schema.players)
    .where(eq(schema.players.id, playerId));
  if (!player?.isJunior) return false;
  const [round] = await tx
    .select({ allowsJuniors: schema.rounds.allowsJuniors })
    .from(schema.rounds)
    .where(eq(schema.rounds.id, roundId))
    .for("share");
  return !round?.allowsJuniors;
}

/** Påmeldte spillere i rekkefølgen de meldte seg på. */
export async function getSignups(roundId: number) {
  return db
    .select({
      playerId: schema.players.id,
      firstName: schema.players.firstName,
      lastName: schema.players.lastName,
      level: schema.players.level,
      ranking: schema.players.ranking,
      womenRanking: schema.players.womenRanking,
      gender: schema.players.gender,
      wantsWomensLeague: schema.players.wantsWomensLeague,
      isJunior: schema.players.isJunior,
      active: schema.players.active,
    })
    .from(schema.roundSignups)
    .innerJoin(schema.players, eq(schema.players.id, schema.roundSignups.playerId))
    .where(eq(schema.roundSignups.roundId, roundId))
    .orderBy(asc(schema.roundSignups.createdAt));
}

/**
 * Runden admin jobber med: en startet runde hvis det finnes en, ellers neste runde
 * med åpen påmelding. `round` er null hvis neste runde ikke er opprettet ennå.
 */
export async function findAdminRound() {
  const started = await findStartedRound();
  if (started) {
    return {
      date: started.playedOn,
      round: { ...started, status: "started" as const },
    };
  }
  return findNextRound();
}

/**
 * Gruppene i runden, «Alle» først og så damegruppene, med spillerne sortert etter ranking.
 * `ranking` er plassen i ligaen gruppen hører til (dameligaens ranking i damegrupper).
 */
export async function getGroups(roundId: number) {
  const rows = await db
    .select({
      groupId: schema.roundGroups.id,
      league: schema.roundGroups.league,
      number: schema.roundGroups.number,
      playerId: schema.players.id,
      firstName: schema.players.firstName,
      lastName: schema.players.lastName,
      ranking: schema.players.ranking,
      womenRanking: schema.players.womenRanking,
      withdrawnStage: schema.roundGroupPlayers.withdrawnStage,
    })
    .from(schema.roundGroups)
    .leftJoin(schema.roundGroupPlayers, eq(schema.roundGroupPlayers.groupId, schema.roundGroups.id))
    .leftJoin(schema.players, eq(schema.players.id, schema.roundGroupPlayers.playerId))
    .where(eq(schema.roundGroups.roundId, roundId))
    .orderBy(
      asc(schema.roundGroups.league),
      asc(schema.roundGroups.number),
      sql`case when ${schema.roundGroups.league} = 'women' then ${schema.players.womenRanking} end asc nulls last`,
      sql`${schema.players.ranking} asc nulls last`,
      asc(schema.players.lastName),
    );

  const groups = new Map<number, RoundGroup>();
  for (const row of rows) {
    const group = groups.get(row.groupId) ?? {
      id: row.groupId,
      league: row.league,
      number: row.number,
      label: groupLabel(row.league, row.number),
      players: [],
    };
    groups.set(row.groupId, group);
    if (row.playerId !== null) {
      group.players.push({
        id: row.playerId,
        firstName: row.firstName!,
        lastName: row.lastName!,
        ranking: row.league === "women" ? row.womenRanking : row.ranking,
        withdrawnStage: row.withdrawnStage,
      });
    }
  }
  return [...groups.values()];
}

type GroupPlayer = {
  id: number;
  firstName: string;
  lastName: string;
  ranking: number | null;
  /** Omgangen spilleren trakk seg i, i American. Ellers null. */
  withdrawnStage: number | null;
};
export type RoundGroup = { id: number; league: League; number: number; label: string; players: GroupPlayer[] };
