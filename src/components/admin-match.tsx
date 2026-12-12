"use client";

import { useActionState, useCallback, useState } from "react";

import type { ResultState } from "@/app/actions/results";
import { PointsForm } from "@/components/points-form";
import { ScoreForm } from "@/components/score-form";
import { formatClock } from "@/lib/dates";
import { describeSource } from "@/lib/match-plan";
import type { MatchSide, RoundMatch } from "@/lib/round-matches";

const sideName = (side: MatchSide) => (side.kind === "player" ? side.name : describeSource(side.source));

/**
 * En kamp i admin-oversikten, med resultat og mulighet for å registrere eller endre det.
 * I American (`stage` er satt) er resultatet poeng. `startAction` er med når kampene må startes
 * før en frist, og `unplayed` betyr at kampen ikke spilles, så begge får poeng for den.
 */
export function AdminMatch({
  match,
  bestOf,
  saveAction,
  startAction,
  unplayed = false,
}: {
  match: RoundMatch;
  bestOf: number;
  saveAction: (prev: ResultState, formData: FormData) => Promise<ResultState>;
  startAction?: () => Promise<ResultState>;
  unplayed?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setEditing(false), []);

  const p1 = sideName(match.player1);
  const p2 = sideName(match.player2);
  const ready = match.player1.kind === "player" && match.player2.kind === "player";
  const hasResult = match.player1Games !== null;

  return (
    <li className="flex flex-col gap-1.5 py-2 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="w-14 shrink-0 text-zinc-500">
          Kamp {match.number}
          {match.pool && <span className="block text-xs">Pulje {match.pool}</span>}
        </span>
        <span className={`flex-1 ${ready ? "" : "text-zinc-500 italic"}`}>
          {p1} <span className="px-1 text-zinc-400">–</span> {p2}
        </span>
        {hasResult && (
          <span className="font-semibold tabular-nums">
            {match.player1Games}–{match.player2Games}
          </span>
        )}
        {hasResult && (
          <span className={match.awaitingConfirmation ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"}>
            {match.awaitingConfirmation ? "venter på bekreftelse" : "✓"}
          </span>
        )}
        {!hasResult && unplayed && <span className="text-zinc-500">Ikke spilt</span>}
        {!hasResult && !unplayed && startAction && (
          <MatchStart startedAt={match.startedAt} startAction={startAction} />
        )}
        {ready && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="font-medium underline">
            {hasResult ? "Endre" : "Registrer"}
          </button>
        )}
      </div>
      {editing && (
        <div className="pl-16">
          {match.stage !== null ? (
            <PointsForm
              action={saveAction}
              player1Name={p1}
              player2Name={p2}
              defaultPoints={[match.player1Games, match.player2Games]}
              submitLabel="Lagre resultat"
              onSaved={close}
              onCancel={close}
            />
          ) : (
            <ScoreForm
              action={saveAction}
              player1Name={p1}
              player2Name={p2}
              bestOf={bestOf}
              defaultGames={[match.player1Games, match.player2Games]}
              submitLabel="Lagre resultat"
              onSaved={close}
              onCancel={close}
            />
          )}
        </div>
      )}
    </li>
  );
}

/** Når kampen ble startet, eller knappen for å starte den. */
function MatchStart({
  startedAt,
  startAction,
}: {
  startedAt: Date | null;
  startAction: () => Promise<ResultState>;
}) {
  const [state, action, pending] = useActionState(startAction, undefined);
  if (startedAt) {
    return <span className="text-zinc-600 dark:text-zinc-400">Startet {formatClock(startedAt)}</span>;
  }
  return (
    <form action={action} className="flex items-baseline gap-2">
      {state?.error && (
        <span role="alert" className="text-red-700 dark:text-red-400">
          {state.error}
        </span>
      )}
      <button type="submit" disabled={pending} className="font-medium underline disabled:opacity-60">
        {pending ? "Starter …" : "Start kamp"}
      </button>
    </form>
  );
}
