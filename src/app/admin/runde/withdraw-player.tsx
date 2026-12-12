"use client";

import { useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";

import { smallButton } from "./styles";

/** Velg en spiller og trekk den fra American-runden. Ber om bekreftelse, siden det ikke kan angres. */
export function WithdrawPlayer({
  players,
  action,
}: {
  players: { id: number; name: string }[];
  action: (playerId: number) => Promise<void>;
}) {
  const [selected, setSelected] = useState("");
  const player = players.find((p) => String(p.id) === selected);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <span className="font-medium">Trekk spiller</span>
        <select
          value={player ? selected : ""}
          onChange={(e) => setSelected(e.target.value)}
          className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="">Velg spiller …</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {player && (
        <ConfirmButton
          key={player.id}
          action={action.bind(null, player.id)}
          label="Trekk"
          question={`Trekke ${player.name} fra runden? Poengene beholdes, men spilleren får ikke flere kamper. Det kan ikke angres.`}
          confirmLabel="Ja, trekk"
          pendingText="Trekker …"
          className={smallButton}
        />
      )}
    </div>
  );
}
