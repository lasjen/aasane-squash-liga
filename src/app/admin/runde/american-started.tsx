import {
  finishRound,
  finishRoundWithoutResults,
  resetRound,
  restartRound,
  startNextStage,
  withdrawPlayer,
} from "@/app/actions/admin-round";
import { adminSaveResult, adminStartMatch } from "@/app/actions/results";
import { AdminMatch } from "@/components/admin-match";
import { ConfirmButton } from "@/components/confirm-button";
import { PendingButton } from "@/components/pending-button";
import { db } from "@/db";
import { AMERICAN_BYE_POINTS } from "@/lib/american";
import { americanDeadline, getAmericanRound, isPastDeadline } from "@/lib/american-round";
import { getRoundMatches } from "@/lib/round-matches";
import { type findStartedRound, getGroups } from "@/lib/rounds";

import { primaryButton, secondaryButton } from "./styles";
import { WithdrawPlayer } from "./withdraw-player";

type Round = NonNullable<Awaited<ReturnType<typeof findStartedRound>>>;

/** En American-runde som er i gang: omgangen, tabellen og tidligere omganger. */
export async function AmericanStarted({ round }: { round: Round }) {
  const [state, details, groups] = await Promise.all([
    getAmericanRound(db, round.id),
    getRoundMatches(round.id),
    getGroups(round.id),
  ]);
  const { stage, table } = state;
  const names = new Map(groups.flatMap((g) => g.players.map((p) => [p.id, `${p.firstName} ${p.lastName}`])));
  const nameOf = (id: number) => names.get(id) ?? "Ukjent spiller";

  const deadline = americanDeadline(round);
  const pastDeadline = isPastDeadline(round);
  const unplayed = new Set(state.matches.filter((m) => m.unplayed).map((m) => m.id));
  const missing = state.matches.filter((m) => m.player1Games === null);
  // Startet uten resultat, eller kan fortsatt startes. Da kan resultatet være glemt.
  const undecided = missing.filter((m) => !m.unplayed);
  const unconfirmed = details.filter((m) => m.awaitingConfirmation).length;
  const results = state.matches.length - missing.length;

  const moreStages = deadline === null ? stage < round.americanStages : !pastDeadline;
  const enoughPlayers = table.filter((p) => !p.withdrawn).length >= 2;
  const canStartNext = missing.length === 0 && moreStages && enoughPlayers;

  const playing = new Set(state.matches.filter((m) => m.stage === stage).flatMap((m) => [m.player1Id, m.player2Id]));
  const sittingOut = table.filter((p) => !p.withdrawn && !playing.has(p.playerId));

  const unconfirmedText =
    unconfirmed > 0
      ? `${unconfirmed} ${unconfirmed === 1 ? "resultat venter" : "resultater venter"} fortsatt på bekreftelse fra motspilleren. `
      : "";
  const finishText = `Resultatlisten lages, ${
    round.affectsRanking ? "rankingen oppdateres" : "rankingen endres ikke"
  }, og påmeldingen til neste runde åpner.`;
  const undecidedText = undecided.map((m) => `${nameOf(m.player1Id)} – ${nameOf(m.player2Id)}`).join(", ");
  const finishClass = canStartNext || missing.length > unplayed.size ? secondaryButton : primaryButton;

  const matchList = (n: number) => (
    <ol className="divide-y divide-zinc-200 dark:divide-zinc-800">
      {details
        .filter((m) => m.stage === n)
        .map((m) => (
          <AdminMatch
            key={m.id}
            match={m}
            bestOf={round.bestOf}
            saveAction={adminSaveResult.bind(null, m.id)}
            unplayed={unplayed.has(m.id)}
            startAction={deadline !== null ? adminStartMatch.bind(null, m.id) : undefined}
          />
        ))}
    </ol>
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">
          American · omgang {stage}
          {deadline === null && ` av ${round.americanStages}`}
          {deadline !== null && ` · siste kampstart ${deadline.slice(-5)}${pastDeadline ? " (gått ut)" : ""}`}
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {round.affectsRanking ? "Resultatet påvirker rankingen." : "Resultatet påvirker ikke rankingen."}
          {deadline !== null &&
            (pastDeadline
              ? ` Startede kamper kan spilles ferdig. Kamper uten resultat gir ${AMERICAN_BYE_POINTS} poeng til begge.`
              : ` Kampene må startes før kl. ${deadline.slice(-5)}.`)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {canStartNext &&
          (unconfirmed > 0 ? (
            <ConfirmButton
              action={startNextStage.bind(null, round.id, stage)}
              label={`Start omgang ${stage + 1}`}
              question={`${unconfirmedText}Sette opp omgang ${stage + 1} likevel?`}
              confirmLabel="Ja, start omgangen"
              pendingText="Setter opp …"
              className={primaryButton}
            />
          ) : (
            <form action={startNextStage.bind(null, round.id, stage)}>
              <PendingButton pendingText="Setter opp …" className={primaryButton}>
                {`Start omgang ${stage + 1}`}
              </PendingButton>
            </form>
          ))}

        {deadline === null && missing.length > 0 ? (
          <button type="button" disabled className={secondaryButton}>
            Avslutt runde
          </button>
        ) : undecided.length > 0 ? (
          <ConfirmButton
            action={finishRoundWithoutResults.bind(null, round.id)}
            label="Avslutt runde"
            question={`${unconfirmedText}Disse kampene mangler resultat: ${undecidedText}. Avslutter du nå, får begge spillerne ${AMERICAN_BYE_POINTS} poeng. ${finishText}`}
            confirmLabel="Ja, avslutt uten resultatene"
            pendingText="Avslutter …"
            className={finishClass}
          />
        ) : (
          <ConfirmButton
            action={finishRound.bind(null, round.id)}
            label="Avslutt runde"
            question={`${unconfirmedText}Avslutte runden? ${finishText}`}
            confirmLabel="Ja, avslutt"
            pendingText="Avslutter …"
            className={finishClass}
          />
        )}

        <ConfirmButton
          action={restartRound.bind(null, round.id)}
          label="Restart runde"
          question="Vil du virkelig restarte? Omgang 1 settes opp på nytt fra påmeldingene, og alle omganger og registrerte resultater forsvinner."
          confirmLabel="Ja, restart"
          pendingText="Restarter …"
          className={secondaryButton}
        />
        <ConfirmButton
          action={resetRound.bind(null, round.id)}
          label="Reset runde"
          question={`Sette runden tilbake til før «Start runde»? Alle kampene slettes${
            results > 0 ? `, sammen med ${results} ${results === 1 ? "registrert resultat" : "registrerte resultater"}` : ""
          }. Påmeldingene beholdes, og du kan bytte spilleform.`}
          confirmLabel="Ja, reset"
          pendingText="Resetter …"
          className={secondaryButton}
        />
        {undecided.length > 0 && (
          <span className="text-sm text-zinc-600 dark:text-zinc-400">
            {undecided.length} {undecided.length === 1 ? "kamp mangler" : "kamper mangler"} resultat
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h3 className="font-semibold">Omgang {stage}</h3>
          {matchList(stage)}
          {sittingOut.length > 0 && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Står over ({AMERICAN_BYE_POINTS} poeng): {sittingOut.map((p) => nameOf(p.playerId)).join(", ")}
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Tabell</h3>
          <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-3 py-2 text-right font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Navn</th>
                  <th className="px-3 py-2 text-right font-medium">Poeng</th>
                  <th className="px-3 py-2 font-medium">Seire–tap</th>
                  <th className="px-3 py-2 text-right font-medium">Over</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {table.map((p, i) => (
                  <tr key={p.playerId} className={p.withdrawn ? "text-zinc-500" : undefined}>
                    <td className="px-3 py-2 text-right tabular-nums">{i + 1}</td>
                    <td className="px-3 py-2">
                      {nameOf(p.playerId)}
                      {p.withdrawn && " (trukket)"}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{p.points}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {p.wins}–{p.losses}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.byes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <WithdrawPlayer
            players={table
              .filter((p) => !p.withdrawn)
              .map((p) => ({ id: p.playerId, name: nameOf(p.playerId) }))}
            action={withdrawPlayer.bind(null, round.id)}
          />
        </section>
      </div>

      {stage > 1 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">Tidligere omganger</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Retter du et resultat her, oppdateres tabellen, men ikke kampene som allerede er satt opp.
          </p>
          {Array.from({ length: stage - 1 }, (_, i) => stage - 1 - i).map((n) => (
            <details key={n} className="rounded-lg border border-zinc-200 px-4 py-2 dark:border-zinc-800">
              <summary className="cursor-pointer font-medium">Omgang {n}</summary>
              {matchList(n)}
            </details>
          ))}
        </section>
      )}
    </>
  );
}
