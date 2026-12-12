import { planFirstStage } from "@/lib/american";
import type { getSignups } from "@/lib/rounds";

type Signup = Awaited<ReturnType<typeof getSignups>>[number];

/** Kampene i omgang 1 hvis American-runden startes nå, satt opp på samme måte som «Start runde». */
export function AmericanPreview({ participants }: { participants: Signup[] }) {
  // Samme rekkefølge som getAmericanRound bruker.
  const seeded = [...participants].sort(
    (a, b) =>
      (a.ranking ?? Infinity) - (b.ranking ?? Infinity) ||
      a.lastName.localeCompare(b.lastName, "nb") ||
      a.firstName.localeCompare(b.firstName, "nb") ||
      a.playerId - b.playerId,
  );
  const plan = planFirstStage(seeded.map((p) => p.playerId));
  const label = (id: number) => {
    const p = seeded.find((s) => s.playerId === id)!;
    return (
      <>
        {p.firstName} {p.lastName} <span className="text-zinc-500 tabular-nums">({p.ranking ?? "–"})</span>
      </>
    );
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">Omgang 1 med nåværende påmelding</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Øvre halvdel av rankingen møter nedre halvdel. Endres påmeldingen eller rankingen før start, endres også
          kampene.
        </p>
      </div>
      <ol className="grid gap-x-6 gap-y-1 rounded-lg border border-dashed border-zinc-300 p-3 text-sm sm:grid-cols-2 dark:border-zinc-700">
        {plan.matches.map(([a, b], i) => (
          <li key={a} className="flex gap-2">
            <span className="w-14 shrink-0 text-zinc-500">Kamp {i + 1}</span>
            <span>
              {label(a)} <span className="px-1 text-zinc-400">–</span> {label(b)}
            </span>
          </li>
        ))}
        {plan.sittingOut !== null && (
          <li className="flex gap-2">
            <span className="w-14 shrink-0 text-zinc-500">Over</span>
            <span>{label(plan.sittingOut)}</span>
          </li>
        )}
      </ol>
    </section>
  );
}
