"use server";

import { refresh } from "next/cache";

import { eq } from "drizzle-orm";

import { db, schema } from "@/db";
import { AMERICAN_BYE_POINTS, parseAmericanScore } from "@/lib/american";
import { isPastDeadline } from "@/lib/american-round";
import { logAction, playerLabel, roundLabel, type Actor } from "@/lib/audit";
import { requireOperator } from "@/lib/auth/admin-session";
import { requirePlayer } from "@/lib/auth/session";
import { confirmResult, lockMatch, markStarted, saveResult } from "@/lib/match-results";
import { finishedRoundEditProblem, saveRoundResults } from "@/lib/round-results";
import { parseScore } from "@/lib/score";

export type ResultState = { error?: string; saved?: boolean } | undefined;

type LockedMatch = NonNullable<Awaited<ReturnType<typeof lockMatch>>>;

/** Resultatet fra skjemaet: poeng i American, ellers vunne sett. */
function parseResult(match: LockedMatch, formData: FormData) {
  const player1 = formData.get("player1Games");
  const player2 = formData.get("player2Games");
  return match.format === "american"
    ? parseAmericanScore(player1, player2)
    : parseScore(player1, player2, match.bestOf);
}

/** Om kampene i runden må startes før fristen (American til tiden er ute). */
const mustBeStarted = (match: LockedMatch) =>
  match.format === "american" && match.americanLastStartMinutes !== null;

/**
 * Spilleren registrerer resultat for egen kamp, eller retter et resultat som ikke er bekreftet.
 * Resultatet venter deretter på at motspilleren bekrefter.
 */
export async function reportResult(
  matchId: number,
  _prev: ResultState,
  formData: FormData,
): Promise<ResultState> {
  const me = await requirePlayer();
  const error = await db.transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match || match.roundStatus !== "started") return "Runden er ikke i gang lenger.";
    if (match.player1Id === null || match.player2Id === null) {
      return "Motstanderen er ikke klar ennå. Den avgjøres av de første kampene.";
    }
    if (me.id !== match.player1Id && me.id !== match.player2Id) {
      return "Du kan bare registrere resultat for egne kamper.";
    }
    if (match.confirmedAt) return "Resultatet er bekreftet. Kontakt en admin hvis det er feil.";
    if (mustBeStarted(match) && match.startedAt === null) {
      return "Kampen er ikke startet. Trykk «Start kamp» først, eller kontakt en admin hvis den er spilt.";
    }
    const score = parseResult(match, formData);
    if (!score.ok) return score.error;

    await saveResult(
      tx,
      { id: match.id, groupId: match.groupId, player1Id: match.player1Id, player2Id: match.player2Id },
      score.player1Games,
      score.player2Games,
      me.id,
      false,
    );
    return null;
  });
  if (error) return { error };

  refresh();
  return { saved: true };
}

/**
 * Starter kampen hvis den kan startes, ellers gis en forklaring. `playerId` er spilleren som
 * starter egen kamp, eller null når det er admin. Er kampen alt startet, skjer ingenting.
 */
async function startLocked(matchId: number, byId: number, playerId: number | null) {
  return db.transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match || match.roundStatus !== "started") return { error: "Runden er ikke i gang lenger." };
    if (!mustBeStarted(match)) return { error: "Kampene i denne runden trenger ikke å startes." };
    if (playerId !== null && playerId !== match.player1Id && playerId !== match.player2Id) {
      return { error: "Du kan bare starte egne kamper." };
    }
    if (match.startedAt !== null || match.status === "played") return { started: false };
    if (isPastDeadline(match)) {
      return { error: `Fristen for å starte kamper har gått ut. Kampen spilles ikke, og begge får ${AMERICAN_BYE_POINTS} poeng.` };
    }
    await markStarted(tx, match.id, byId);
    return { started: true };
  });
}

/** En av spillerne starter kampen (American til tiden er ute). Må skje før fristen. */
export async function startMatch(matchId: number): Promise<ResultState> {
  const me = await requirePlayer();
  const outcome = await startLocked(matchId, me.id, me.id);
  // Siden oppdateres også ved feil, så en gammel side viser at fristen har gått ut.
  refresh();
  return outcome.error ? { error: outcome.error } : { saved: true };
}

/** Admin starter kampen for spillerne. Samme frist gjelder. */
export async function adminStartMatch(matchId: number): Promise<ResultState> {
  const admin = await requireOperator();
  const outcome = await startLocked(matchId, admin.id, null);
  if (outcome.started) await logStart(admin, matchId);
  refresh();
  return outcome.error ? { error: outcome.error } : { saved: true };
}

/** Motspilleren godtar resultatet den andre spilleren registrerte. */
export async function confirmMatchResult(matchId: number): Promise<void> {
  const me = await requirePlayer();

  await db.transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match || match.roundStatus !== "started") return;
    const isPlayer = me.id === match.player1Id || me.id === match.player2Id;
    // Den som registrerte kan ikke bekrefte sitt eget resultat.
    if (!isPlayer || match.status !== "played" || match.confirmedAt || match.reportedById === me.id) return;
    await confirmResult(tx, match.id, me.id);
  });

  refresh();
}

/** Admin registrerer eller endrer resultatet. Det regnes som bekreftet med en gang. */
export async function adminSaveResult(
  matchId: number,
  _prev: ResultState,
  formData: FormData,
): Promise<ResultState> {
  const admin = await requireOperator();
  const error = await db.transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match || match.roundStatus !== "started") return "Runden er ikke i gang lenger.";
    if (match.player1Id === null || match.player2Id === null) {
      return "Spillerne i kampen er ikke klare ennå.";
    }
    const score = parseResult(match, formData);
    if (!score.ok) return score.error;
    await saveResult(
      tx,
      { id: match.id, groupId: match.groupId, player1Id: match.player1Id, player2Id: match.player2Id },
      score.player1Games,
      score.player2Games,
      admin.id,
      true,
    );
    // Har admin et resultat, er kampen spilt, også om ingen husket å trykke «Start kamp».
    if (mustBeStarted(match)) await markStarted(tx, match.id, admin.id);
    return null;
  });
  if (error) return { error };

  await logResult(admin, matchId, "resultat.registrert", "Registrerte resultat");
  refresh();
  return { saved: true };
}

/**
 * Admin registrerer eller retter et resultat i en avsluttet runde. Resultatlisten og
 * rankingen regnes ut på nytt fra rankingen før runden.
 */
export async function adminCorrectResult(
  matchId: number,
  _prev: ResultState,
  formData: FormData,
): Promise<ResultState> {
  const admin = await requireOperator();
  const error = await db.transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match) return "Fant ikke kampen.";
    const problem = await finishedRoundEditProblem(tx, match.roundId);
    if (problem) return problem;
    if (match.player1Id === null || match.player2Id === null) {
      return "Spillerne i kampen er ikke klare ennå. Registrer de første kampene i gruppen først.";
    }
    const score = parseResult(match, formData);
    if (!score.ok) return score.error;
    await saveResult(
      tx,
      { id: match.id, groupId: match.groupId, player1Id: match.player1Id, player2Id: match.player2Id },
      score.player1Games,
      score.player2Games,
      admin.id,
      true,
    );
    // Har admin et resultat, er kampen spilt, også om ingen husket å trykke «Start kamp».
    if (mustBeStarted(match)) await markStarted(tx, match.id, admin.id);
    await saveRoundResults(tx, match.roundId);
    return null;
  });
  if (error) return { error };

  await logResult(admin, matchId, "resultat.rettet", "Rettet resultat i avsluttet runde (ny resultatliste og ranking)");
  refresh();
  return { saved: true };
}

/** Logger at admin startet en kamp. */
async function logStart(actor: Actor, matchId: number) {
  const [m] = await db
    .select({
      roundId: schema.matches.roundId,
      player1Id: schema.matches.player1Id,
      player2Id: schema.matches.player2Id,
    })
    .from(schema.matches)
    .where(eq(schema.matches.id, matchId));
  if (!m?.player1Id || !m.player2Id) return;
  const [p1, p2, round] = await Promise.all([
    playerLabel(m.player1Id),
    playerLabel(m.player2Id),
    roundLabel(m.roundId),
  ]);
  await logAction(actor, "kamp.startet", `Startet kampen ${p1} – ${p2} (${round})`);
}

/** Logger et resultat admin har lagret, med spillere, resultat og rundedato. */
async function logResult(actor: Actor, matchId: number, action: string, verb: string) {
  const [m] = await db
    .select({
      roundId: schema.matches.roundId,
      player1Id: schema.matches.player1Id,
      player2Id: schema.matches.player2Id,
      player1Games: schema.matches.player1Games,
      player2Games: schema.matches.player2Games,
    })
    .from(schema.matches)
    .where(eq(schema.matches.id, matchId));
  if (!m) return;
  const [p1, p2, round] = await Promise.all([
    m.player1Id ? playerLabel(m.player1Id) : "?",
    m.player2Id ? playerLabel(m.player2Id) : "?",
    roundLabel(m.roundId),
  ]);
  await logAction(actor, action, `${verb}: ${p1} – ${p2} ${m.player1Games}–${m.player2Games} (${round})`);
}
