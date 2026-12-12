import "server-only";

import { asc, eq, inArray, sql } from "drizzle-orm";

import { db, schema } from "@/db";
import {
  type AmericanStage,
  americanTable,
  isUnplayed,
  lastStartAt,
  planFirstStage,
} from "@/lib/american";
import { osloNow } from "@/lib/dates";
import { MIN_PLAYERS } from "@/lib/groups";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type DeadlineFields = { playedOn: string; endsAt: string; americanLastStartMinutes: number | null };

/**
 * Fristen for å starte en kamp, på samme form som osloNow, eller null når runden har fast
 * antall omganger.
 */
export function americanDeadline(round: DeadlineFields): string | null {
  return round.americanLastStartMinutes === null
    ? null
    : lastStartAt(round.playedOn, round.endsAt, round.americanLastStartMinutes);
}

/** Om fristen for å starte en kamp har gått ut. Alltid false med fast antall omganger. */
export function isPastDeadline(round: DeadlineFields, now: Date = new Date()): boolean {
  const deadline = americanDeadline(round);
  return deadline !== null && osloNow(now) >= deadline;
}

/**
 * Deltakerne, kampene og tabellen i en American-runde. `seeds` er deltakerne etter ranking.
 *
 * `rankingBefore` brukes i stedet for dagens ranking når resultatlisten lages, så likt antall
 * poeng avgjøres likt hver gang den regnes ut. `finished` betyr at runden avsluttes nå eller er
 * avsluttet, så alle kamper uten resultat regnes som ikke spilt.
 */
export async function getAmericanRound(
  executor: typeof db | Transaction,
  roundId: number,
  { rankingBefore, finished }: { rankingBefore?: ReadonlyMap<number, number>; finished?: boolean } = {},
) {
  const [round] = await executor
    .select({
      status: schema.rounds.status,
      playedOn: schema.rounds.playedOn,
      endsAt: schema.rounds.endsAt,
      americanLastStartMinutes: schema.rounds.americanLastStartMinutes,
    })
    .from(schema.rounds)
    .where(eq(schema.rounds.id, roundId));
  const players = await executor
    .select({
      id: schema.players.id,
      groupId: schema.roundGroupPlayers.groupId,
      withdrawnStage: schema.roundGroupPlayers.withdrawnStage,
    })
    .from(schema.roundGroupPlayers)
    .innerJoin(schema.players, eq(schema.players.id, schema.roundGroupPlayers.playerId))
    .where(eq(schema.roundGroupPlayers.roundId, roundId))
    .orderBy(
      sql`${schema.players.ranking} asc nulls last`,
      asc(schema.players.lastName),
      asc(schema.players.firstName),
      asc(schema.players.id),
    );
  if (rankingBefore) {
    const rank = (id: number) => rankingBefore.get(id) ?? Number.MAX_SAFE_INTEGER;
    players.sort((a, b) => rank(a.id) - rank(b.id));
  }

  const rows = await executor
    .select({
      id: schema.matches.id,
      number: schema.matches.number,
      stage: schema.matches.stage,
      player1Id: schema.matches.player1Id,
      player2Id: schema.matches.player2Id,
      player1Games: schema.matches.player1Games,
      player2Games: schema.matches.player2Games,
      startedAt: schema.matches.startedAt,
    })
    .from(schema.matches)
    .where(eq(schema.matches.roundId, roundId))
    .orderBy(asc(schema.matches.number));

  const deadlinePassed = isPastDeadline(round);
  const matches = rows.map((m) => ({
    ...m,
    // I American er omgangen og begge spillerne alltid satt.
    stage: m.stage!,
    player1Id: m.player1Id!,
    player2Id: m.player2Id!,
    unplayed: isUnplayed(m, { finished: finished ?? round.status === "finished", deadlinePassed }),
  }));
  const withdrawn = new Map(
    players.flatMap((p) => (p.withdrawnStage === null ? [] : [[p.id, p.withdrawnStage] as const])),
  );
  const seeds = players.map((p) => p.id);
  return {
    groupId: players[0]?.groupId ?? null,
    seeds,
    matches,
    /** Omgangen som er i gang, eller 0 hvis ingen kamper er satt opp. */
    stage: Math.max(0, ...matches.map((m) => m.stage)),
    table: americanTable(seeds, matches, withdrawn),
  };
}

/** Setter inn kampene i en omgang. Kampnumrene fortsetter der forrige omgang sluttet. */
export async function insertStage(
  tx: Transaction,
  { roundId, groupId, stage, plan, existing }: {
    roundId: number;
    groupId: number;
    stage: number;
    plan: AmericanStage;
    existing: { number: number }[];
  },
) {
  const last = Math.max(0, ...existing.map((m) => m.number));
  await tx.insert(schema.matches).values(
    plan.matches.map(([player1Id, player2Id], i) => ({
      roundId,
      groupId,
      stage,
      number: last + i + 1,
      player1Id,
      player2Id,
    })),
  );
}

/**
 * Legger de første påmeldte, så mange det er plass til, i én gruppe og setter opp omgang 1.
 * Det som var satt opp fra før, slettes. Returnerer antall spillere hvis det er for få, ellers null.
 */
export async function buildAmerican(tx: Transaction, roundId: number, maxPlayers: number): Promise<number | null> {
  const participants = await tx
    .select({ id: schema.roundSignups.playerId })
    .from(schema.roundSignups)
    .where(eq(schema.roundSignups.roundId, roundId))
    .orderBy(asc(schema.roundSignups.createdAt))
    .limit(maxPlayers);
  if (participants.length < MIN_PLAYERS) return participants.length;

  // Spillerne og kampene i gruppene slettes sammen med gruppene (ON DELETE CASCADE).
  await tx.delete(schema.roundGroups).where(eq(schema.roundGroups.roundId, roundId));
  const [group] = await tx
    .insert(schema.roundGroups)
    .values({ roundId, league: "open", number: 1 })
    .returning({ id: schema.roundGroups.id });
  await tx
    .insert(schema.roundGroupPlayers)
    .values(participants.map((p) => ({ roundId, groupId: group.id, playerId: p.id })));

  const { seeds } = await getAmericanRound(tx, roundId);
  await insertStage(tx, { roundId, groupId: group.id, stage: 1, plan: planFirstStage(seeds), existing: [] });
  return null;
}

/** Sletter kampene med disse id-ene. */
export async function deleteMatches(tx: Transaction, ids: number[]) {
  if (ids.length > 0) await tx.delete(schema.matches).where(inArray(schema.matches.id, ids));
}
