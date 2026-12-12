"use client";

import { useState } from "react";

import { PendingButton } from "@/components/pending-button";
import {
  AMERICAN_POINTS,
  DEFAULT_LAST_START_MINUTES,
  MAX_AMERICAN_STAGES,
  MAX_LAST_START_MINUTES,
  MIN_AMERICAN_STAGES,
} from "@/lib/american";

import { smallButton } from "./styles";

export type PlayFormat = {
  format: "groups" | "american";
  americanStages: number;
  americanLastStartMinutes: number | null;
  affectsRanking: boolean;
};

const input = "rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900";

/**
 * Valg av spilleform før runden er startet. Feltene for American vises bare når det er valgt.
 * Gi komponenten en `key` av `saved`, så skjemaet starter på nytt fra det som er lagret.
 */
export function PlayFormatForm({
  saved,
  action,
}: {
  saved: PlayFormat;
  action: (formData: FormData) => Promise<void>;
}) {
  const savedLength = saved.americanLastStartMinutes === null ? "stages" : "time";
  const [format, setFormat] = useState<string>(saved.format);
  const [length, setLength] = useState<string>(savedLength);

  return (
    <form
      action={action}
      // React nullstiller feltene etter lagring. Da må det som vises, følge med.
      onReset={() => {
        setFormat(saved.format);
        setLength(savedLength);
      }}
      className="flex flex-col items-start gap-3 rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800"
    >
      <label className="flex items-center gap-2">
        <span className="font-medium">Spilleform</span>
        <select
          name="format"
          defaultValue={saved.format}
          onChange={(e) => setFormat(e.target.value)}
          className={input}
        >
          <option value="groups">Grupper</option>
          <option value="american">American</option>
        </select>
      </label>

      {format === "american" && (
        <>
          <p className="text-zinc-600 dark:text-zinc-400">
            Korte kamper på {AMERICAN_POINTS} poeng. Etter hver omgang møter de med flest poeng hverandre.
          </p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium">Lengde</legend>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="length"
                  value="stages"
                  defaultChecked={savedLength === "stages"}
                  onChange={() => setLength("stages")}
                />
                Fast antall omganger
              </label>
              {length === "stages" && (
                <select
                  name="stages"
                  aria-label="Antall omganger"
                  defaultValue={saved.americanStages}
                  className={input}
                >
                  {Array.from(
                    { length: MAX_AMERICAN_STAGES - MIN_AMERICAN_STAGES + 1 },
                    (_, i) => MIN_AMERICAN_STAGES + i,
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n} omganger
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="length"
                  value="time"
                  defaultChecked={savedLength === "time"}
                  onChange={() => setLength("time")}
                />
                Til tiden er ute
              </label>
              {length === "time" && (
                <label className="flex items-center gap-2">
                  Siste kampstart
                  <input
                    type="number"
                    name="lastStartMinutes"
                    required
                    min={1}
                    max={MAX_LAST_START_MINUTES}
                    defaultValue={saved.americanLastStartMinutes ?? DEFAULT_LAST_START_MINUTES}
                    className={`w-16 ${input}`}
                  />
                  minutter før slutt
                </label>
              )}
            </div>
          </fieldset>
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <legend className="mb-1 font-medium">Skal resultatet påvirke rankingen?</legend>
            {[
              { value: "yes", label: "Ja", affects: true },
              { value: "no", label: "Nei", affects: false },
            ].map((o) => (
              <label key={o.value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="affectsRanking"
                  value={o.value}
                  required
                  // Ikke noe forhåndsvalg første gang American velges.
                  defaultChecked={saved.format === "american" && saved.affectsRanking === o.affects}
                />
                {o.label}
              </label>
            ))}
          </fieldset>
        </>
      )}

      <PendingButton pendingText="Lagrer …" className={smallButton}>
        Lagre spilleform
      </PendingButton>
    </form>
  );
}
