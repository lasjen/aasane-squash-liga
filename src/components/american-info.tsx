import { AMERICAN_POINTS, lastStartAt } from "@/lib/american";

/** Forteller spillerne at runden spilles som American, hvor lenge, og om rankingen påvirkes. */
export function AmericanInfo({
  date,
  round,
}: {
  date: string;
  round: {
    endsAt: string;
    americanStages: number;
    americanLastStartMinutes: number | null;
    affectsRanking: boolean;
  };
}) {
  const minutes = round.americanLastStartMinutes;
  return (
    <p className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900">
      <span className="font-medium">Denne runden spilles som American:</span> korte kamper på {AMERICAN_POINTS} poeng.{" "}
      {minutes === null
        ? `Det spilles opptil ${round.americanStages} omganger.`
        : `Det spilles til tiden er ute, og kampene må startes før kl. ${lastStartAt(date, round.endsAt, minutes).slice(-5)}.`}{" "}
      Resultatet {round.affectsRanking ? "påvirker" : "påvirker ikke"} rankingen.
    </p>
  );
}
