import type { AmericanStanding } from "@/lib/american";

/** Den løpende tabellen i en American-runde. `highlight` er spilleren som ser på siden. */
export function AmericanTable({
  table,
  nameOf,
  highlight,
}: {
  table: AmericanStanding[];
  nameOf: (playerId: number) => string;
  highlight?: number;
}) {
  return (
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
            <tr
              key={p.playerId}
              className={`${p.withdrawn ? "text-zinc-500" : ""} ${
                p.playerId === highlight ? "bg-zinc-100 font-medium dark:bg-zinc-900" : ""
              }`}
            >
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
  );
}
