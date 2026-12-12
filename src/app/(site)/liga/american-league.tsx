import { confirmMatchResult, reportResult, startMatch } from "@/app/actions/results";
import { AmericanInfo } from "@/components/american-info";
import { AmericanTable } from "@/components/american-table";
import { MatchList } from "@/components/match-list";
import { db } from "@/db";
import { AMERICAN_BYE_POINTS } from "@/lib/american";
import { americanDeadline, getAmericanRound } from "@/lib/american-round";
import { getRoundMatches, type RoundMatch } from "@/lib/round-matches";
import { type findStartedRound, getGroups } from "@/lib/rounds";

import { MyMatch } from "./my-match";

type Round = NonNullable<Awaited<ReturnType<typeof findStartedRound>>>;

/** Liga-siden når runden spilles som American: egen kamp øverst, så tabellen og resten av kampene. */
export async function AmericanLeague({ round, meId }: { round: Round; meId: number }) {
  const [{ stage, table, matches: state }, matches, groups] = await Promise.all([
    getAmericanRound(db, round.id),
    getRoundMatches(round.id),
    getGroups(round.id),
  ]);
  const names = new Map(groups.flatMap((g) => g.players.map((p) => [p.id, `${p.firstName} ${p.lastName}`])));
  const nameOf = (id: number) => names.get(id) ?? "Ukjent spiller";
  const unplayed = new Set(state.filter((m) => m.unplayed).map((m) => m.id));
  const deadline = americanDeadline(round);

  const me = table.find((p) => p.playerId === meId);
  const isMine = (m: RoundMatch) => [m.player1, m.player2].some((s) => s.kind === "player" && s.id === meId);
  const inStage = matches.filter((m) => m.stage === stage);
  const myMatch = inStage.find(isMine);
  // Resultater fra tidligere omganger som fortsatt kan bekreftes eller rettes.
  const earlier = matches.filter((m) => m.stage !== stage && isMine(m) && m.awaitingConfirmation);
  const playing = new Set(state.filter((m) => m.stage === stage).flatMap((m) => [m.player1Id, m.player2Id]));
  const sittingOut = table.filter((p) => !p.withdrawn && !playing.has(p.playerId));

  const myMatchCard = (m: RoundMatch) => (
    <MyMatch
      key={m.id}
      match={m}
      meId={meId}
      bestOf={round.bestOf}
      reportAction={reportResult.bind(null, m.id)}
      confirmAction={confirmMatchResult.bind(null, m.id)}
      unplayed={unplayed.has(m.id)}
      start={deadline === null ? undefined : { action: startMatch.bind(null, m.id), before: deadline.slice(-5) }}
    />
  );

  return (
    <>
      <AmericanInfo date={round.playedOn} round={round} />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold tracking-tight">
          Omgang {stage}
          {deadline === null && ` av ${round.americanStages}`}
        </h2>
        {!me ? (
          <p className="text-zinc-600 dark:text-zinc-400">Du er ikke med i denne runden.</p>
        ) : myMatch ? (
          <ol className="flex flex-col gap-3">{myMatchCard(myMatch)}</ol>
        ) : me.withdrawn ? (
          <p className="text-zinc-600 dark:text-zinc-400">
            Du er trukket fra runden. Poengene dine så langt står i tabellen.
          </p>
        ) : (
          <p className="rounded-lg border border-zinc-200 p-4 font-medium dark:border-zinc-800">
            Du står over denne omgangen og får {AMERICAN_BYE_POINTS} poeng.
          </p>
        )}
        {me && !me.withdrawn && (
          <p className="text-sm text-zinc-500">Last siden på nytt for å se nye resultater og neste omgang.</p>
        )}
      </section>

      {earlier.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Resultater som ikke er bekreftet</h2>
          <ol className="flex flex-col gap-3">{earlier.map(myMatchCard)}</ol>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Tabell</h2>
        <AmericanTable table={table} nameOf={nameOf} highlight={meId} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Alle kampene i omgang {stage}</h2>
        <MatchList matches={inStage} highlight={meId} unplayed={unplayed} />
        {sittingOut.length > 0 && (
          <p className="px-2 text-sm text-zinc-600 dark:text-zinc-400">
            Står over: {sittingOut.map((p) => nameOf(p.playerId)).join(", ")}
          </p>
        )}
        {Array.from({ length: Math.max(0, stage - 1) }, (_, i) => stage - 1 - i).map((n) => (
          <details key={n} className="rounded-lg border border-zinc-200 px-4 py-2 dark:border-zinc-800">
            <summary className="cursor-pointer font-medium">Omgang {n}</summary>
            <div className="pt-2">
              <MatchList matches={matches.filter((m) => m.stage === n)} highlight={meId} unplayed={unplayed} />
            </div>
          </details>
        ))}
        <p className="text-sm text-zinc-500">* betyr at resultatet venter på bekreftelse fra motspilleren.</p>
      </section>
    </>
  );
}
