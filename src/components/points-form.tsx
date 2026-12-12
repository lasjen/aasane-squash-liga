"use client";

import { useActionState, useEffect, useState } from "react";

import type { ResultState } from "@/app/actions/results";
import { AMERICAN_POINTS } from "@/lib/american";

/** Det den andre spilleren fikk, eller tomt så lenge det som er skrevet, ikke er gyldige poeng. */
function rest(value: string) {
  const points = Number(value);
  const valid = value.trim() !== "" && Number.isInteger(points) && points >= 0 && points <= AMERICAN_POINTS;
  return valid ? String(AMERICAN_POINTS - points) : "";
}

/**
 * Skjema for resultat i American: poeng for hver spiller, i samme rekkefølge som kampen vises.
 * Fylles den ene inn, regnes den andre ut, siden summen alltid er 21.
 */
export function PointsForm({
  action,
  player1Name,
  player2Name,
  defaultPoints,
  submitLabel,
  onSaved,
  onCancel,
}: {
  action: (prev: ResultState, formData: FormData) => Promise<ResultState>;
  player1Name: string;
  player2Name: string;
  defaultPoints?: [number | null, number | null];
  submitLabel: string;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [points, setPoints] = useState([
    String(defaultPoints?.[0] ?? ""),
    String(defaultPoints?.[1] ?? ""),
  ]);

  useEffect(() => {
    if (state?.saved) onSaved?.();
  }, [state, onSaved]);

  const input = (index: 0 | 1, label: string) => (
    <label className="flex items-center gap-2">
      <span className="min-w-0 truncate">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        name={index === 0 ? "player1Games" : "player2Games"}
        required
        min={0}
        max={AMERICAN_POINTS}
        value={points[index]}
        onChange={(e) => {
          const value = e.target.value;
          setPoints(index === 0 ? [value, rest(value)] : [rest(value), value]);
        }}
        aria-label={`Poeng til ${label}`}
        className="w-16 rounded-md border border-zinc-300 bg-white px-2 py-1.5 tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
      />
    </label>
  );

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {input(0, player1Name)}
        <span className="text-zinc-400">–</span>
        {input(1, player2Name)}
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {state.error}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Lagrer …" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-sm font-medium underline">
            Avbryt
          </button>
        )}
      </div>
    </form>
  );
}
