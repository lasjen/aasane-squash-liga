"use server";

import { redirect } from "next/navigation";

import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth/admin-session";
import { logAction } from "@/lib/audit";
import { deadlineLabel, isTime, MAX_DEADLINE_DAYS } from "@/lib/dates";
import { MAX_PLAYERS_LIMIT, MIN_PLAYERS } from "@/lib/groups";
import { BEST_OF_OPTIONS, type BestOf } from "@/lib/score";
import { MAX_RANKING_RISE_LIMIT } from "@/lib/standings";

const PAGE = "/admin/innstillinger";

/**
 * Lagrer standardverdiene for ligaen. De gjelder runder som lages etter dette;
 * en runde som allerede finnes, endres under Ligarunde → Innstillinger.
 */
export async function saveLeagueSettings(formData: FormData) {
  const actor = await requireAdmin();
  const maxPlayers = Number(formData.get("maxPlayers"));
  const bestOf = Number(formData.get("bestOf"));
  const startsAt = String(formData.get("startsAt") ?? "").slice(0, 5);
  const endsAt = String(formData.get("endsAt") ?? "").slice(0, 5);
  const signupDeadlineDays = Number(formData.get("signupDeadlineDays"));
  const signupDeadlineTime = String(formData.get("signupDeadlineTime") ?? "").slice(0, 5);
  const maxRankingRise = Number(formData.get("maxRankingRise"));

  if (!Number.isInteger(maxPlayers) || maxPlayers < MIN_PLAYERS || maxPlayers > MAX_PLAYERS_LIMIT) {
    redirect(`${PAGE}?melding=ukjent-antall`);
  }
  if (!BEST_OF_OPTIONS.includes(bestOf as BestOf)) redirect(`${PAGE}?melding=ukjent-format`);
  if (!isTime(startsAt) || !isTime(endsAt)) redirect(`${PAGE}?melding=ukjent-tid`);
  if (startsAt >= endsAt) redirect(`${PAGE}?melding=tid-rekkefolge`);
  if (!Number.isInteger(signupDeadlineDays) || signupDeadlineDays < 0 || signupDeadlineDays > MAX_DEADLINE_DAYS) {
    redirect(`${PAGE}?melding=ukjent-frist`);
  }
  if (!isTime(signupDeadlineTime)) redirect(`${PAGE}?melding=ukjent-tid`);
  if (!Number.isInteger(maxRankingRise) || maxRankingRise < 1 || maxRankingRise > MAX_RANKING_RISE_LIMIT) {
    redirect(`${PAGE}?melding=ukjent-rankingendring`);
  }

  const values = {
    maxPlayers,
    bestOf,
    startsAt,
    endsAt,
    signupDeadlineDays,
    signupDeadlineTime,
    maxRankingRise,
    updatedAt: new Date(),
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.leagueSettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: schema.leagueSettings.id, set: values });
    await logAction(
      actor,
      "innstillinger.endret",
      `Satte standardverdier: maks ${maxPlayers} spillere, best av ${bestOf} sett, ${startsAt}–${endsAt}, ` +
        `påmeldingsfrist ${deadlineLabel(signupDeadlineDays)} kl. ${signupDeadlineTime}, ` +
        `maks rankingendring ${maxRankingRise} plasser opp`,
      tx,
    );
  });
  redirect(`${PAGE}?melding=lagret`);
}
