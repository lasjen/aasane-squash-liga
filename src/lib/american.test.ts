import { describe, expect, it } from "vitest";

import {
  type AmericanMatch,
  americanTable,
  isUnplayed,
  lastStartAt,
  parseAmericanScore,
  planFirstStage,
  planNextStage,
} from "./american";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Kamp der spiller `a` fikk `points` poeng og `b` fikk resten av de 21. */
const match = (stage: number, a: number, b: number, points: number): AmericanMatch => ({
  stage,
  player1Id: a,
  player2Id: b,
  player1Games: points,
  player2Games: 21 - points,
});
const noResult = (stage: number, a: number, b: number, unplayed: boolean): AmericanMatch => ({
  stage,
  player1Id: a,
  player2Id: b,
  player1Games: null,
  player2Games: null,
  unplayed,
});

const order = (seeds: number[], matches: AmericanMatch[]) => americanTable(seeds, matches).map((p) => p.playerId);
const row = (id: number, seeds: number[], matches: AmericanMatch[], withdrawn?: Map<number, number>) =>
  americanTable(seeds, matches, withdrawn).find((p) => p.playerId === id)!;
const pairKey = ([a, b]: [number, number]) => [a, b].sort((x, y) => x - y).join("-");

/** Spiller en hel runde der den best rangerte alltid vinner. Gir kampene og hvem som sto over. */
function playRound(count: number, stages: number) {
  const seeds = range(1, count);
  const matches: AmericanMatch[] = [];
  const pairs: string[][] = [];
  const sittingOut: (number | null)[] = [];
  for (let stage = 1; stage <= stages; stage++) {
    const plan = stage === 1 ? planFirstStage(seeds) : planNextStage(americanTable(seeds, matches), matches);
    // Alle er med nøyaktig én gang.
    const everyone = [...plan.matches.flat(), ...(plan.sittingOut === null ? [] : [plan.sittingOut])];
    expect(everyone.sort((a, b) => a - b)).toEqual(seeds);
    pairs.push(plan.matches.map(pairKey));
    sittingOut.push(plan.sittingOut);
    matches.push(...plan.matches.map(([a, b]) => match(stage, Math.min(a, b), Math.max(a, b), 11 + (stage % 5))));
  }
  return { pairs, sittingOut };
}

describe("americanTable", () => {
  it("adds up points, wins and losses", () => {
    const matches = [match(1, 1, 3, 13), match(1, 2, 4, 5), match(2, 1, 4, 10), match(2, 2, 3, 12)];
    expect(americanTable([1, 2, 3, 4], matches).map((p) => [p.playerId, p.points, p.wins, p.losses])).toEqual([
      [4, 27, 2, 0],
      [1, 23, 1, 1],
      [2, 17, 1, 1],
      [3, 17, 0, 2],
    ]);
  });

  it("uses head-to-head when exactly two are tied, regardless of seed", () => {
    // 1 og 2 har 21 poeng og én seier hver. 2 vant kampen mellom dem.
    const matches = [match(1, 2, 1, 13), match(1, 3, 4, 11), match(2, 1, 3, 13), match(2, 4, 2, 13)];
    expect(order([1, 2, 3, 4], matches)).toEqual([4, 2, 1, 3]);
  });

  it("uses seed when more than two are tied", () => {
    // 1, 2 og 3 slår hverandre i ring og får 21 poeng hver, pluss 11 for å stå over.
    const matches = [match(1, 2, 1, 13), match(2, 3, 2, 13), match(3, 1, 3, 13)];
    const table = americanTable([1, 2, 3], matches);
    expect(table.map((p) => p.points)).toEqual([32, 32, 32]);
    expect(table.map((p) => p.playerId)).toEqual([1, 2, 3]);
  });

  it("falls back to seed when nothing is played", () => {
    expect(order([3, 1, 2], [])).toEqual([3, 1, 2]);
  });

  it("gives 11 points for sitting out, but no win or loss", () => {
    const matches = [match(1, 1, 3, 13), match(1, 2, 4, 13)];
    expect(row(5, range(1, 5), matches)).toMatchObject({ points: 11, wins: 0, losses: 0, byes: 1 });
  });

  it("gives both players 11 points for a match that was not played", () => {
    const matches = [match(1, 1, 3, 13), noResult(1, 2, 4, true)];
    for (const id of [2, 4]) {
      expect(row(id, range(1, 4), matches)).toMatchObject({ points: 11, wins: 0, losses: 0, byes: 0, unplayed: 1 });
    }
  });

  it("gives nothing for a match that is still waiting for a result", () => {
    expect(row(2, range(1, 4), [match(1, 1, 3, 13), noResult(1, 2, 4, false)])).toMatchObject({
      points: 0,
      byes: 0,
      unplayed: 0,
    });
  });

  it("lets a result replace the 11 points", () => {
    const matches = [match(1, 1, 3, 13), { ...match(1, 2, 4, 15), unplayed: true }];
    expect(row(2, range(1, 4), matches)).toMatchObject({ points: 15, wins: 1, unplayed: 0 });
  });

  it("keeps a withdrawn player's points, without points for later stages", () => {
    // 4 trakk seg i omgang 2, så 2 står over der.
    const matches = [match(1, 1, 3, 13), match(1, 2, 4, 13), match(2, 1, 3, 13)];
    const withdrawn = new Map([[4, 2]]);
    expect(row(4, range(1, 4), matches, withdrawn)).toMatchObject({ points: 8, byes: 0, withdrawn: true });
    expect(row(2, range(1, 4), matches, withdrawn)).toMatchObject({ points: 24, byes: 1 });
  });

  it("keeps the points for sitting out before the player withdrew", () => {
    // 5 sto over i omgang 1 og trakk seg i omgang 3.
    const matches = [
      match(1, 1, 3, 13), match(1, 2, 4, 13),
      match(2, 1, 2, 13), match(2, 5, 3, 12),
      match(3, 1, 4, 13), match(3, 2, 3, 13),
    ];
    expect(row(5, range(1, 5), matches, new Map([[5, 3]]))).toMatchObject({
      points: 23,
      wins: 1,
      byes: 1,
      withdrawn: true,
    });
  });
});

describe("isUnplayed", () => {
  const waiting = { player1Games: null, startedAt: null };
  const started = { player1Games: null, startedAt: new Date() };
  const played = { player1Games: 13, startedAt: null };

  it("counts a match that was not started when the deadline passed", () => {
    expect(isUnplayed(waiting, { finished: false, deadlinePassed: false })).toBe(false);
    expect(isUnplayed(waiting, { finished: false, deadlinePassed: true })).toBe(true);
    expect(isUnplayed(started, { finished: false, deadlinePassed: true })).toBe(false);
  });

  it("counts every match without a result once the round is finished", () => {
    expect(isUnplayed(started, { finished: true, deadlinePassed: true })).toBe(true);
    expect(isUnplayed(played, { finished: true, deadlinePassed: true })).toBe(false);
  });
});

describe("planFirstStage", () => {
  it("pairs the upper half with the lower half", () => {
    expect(planFirstStage(range(1, 8))).toEqual({
      matches: [[1, 5], [2, 6], [3, 7], [4, 8]],
      sittingOut: null,
    });
  });

  it("lets the lowest ranked sit out with an odd number", () => {
    expect(planFirstStage(range(1, 5))).toEqual({ matches: [[1, 3], [2, 4]], sittingOut: 5 });
  });
});

describe("planNextStage", () => {
  it("pairs from the top of the table", () => {
    const matches = [match(1, 1, 5, 20), match(1, 2, 6, 19), match(1, 3, 7, 18), match(1, 4, 8, 17)];
    expect(planNextStage(americanTable(range(1, 8), matches), matches).matches).toEqual([
      [1, 2], [3, 4], [8, 7], [6, 5],
    ]);
  });

  it("skips to the nearest opponent they have not met", () => {
    // Tabellen er 1, 2, 3, 4, og 1 og 2 har møttes.
    const matches = [match(1, 1, 2, 11), match(1, 3, 4, 11)];
    const table = americanTable(range(1, 4), matches).sort((a, b) => a.playerId - b.playerId);
    expect(planNextStage(table, matches).matches).toEqual([[1, 3], [2, 4]]);
  });

  it("changes earlier pairs when the rest would otherwise be rematches", () => {
    // 1–2 ville vært naturlig, men da måtte 3 og 4 møttes på nytt.
    const matches = [match(1, 3, 4, 11)];
    const table = americanTable(range(1, 4), []);
    expect(planNextStage(table, matches).matches).toEqual([[1, 3], [2, 4]]);
  });

  it("does not set up withdrawn players", () => {
    const matches = [match(1, 1, 3, 13), match(1, 2, 4, 13)];
    const plan = planNextStage(americanTable(range(1, 4), matches, new Map([[4, 2]])), matches);
    expect(plan.sittingOut).not.toBe(4);
    expect(plan.matches.flat()).not.toContain(4);
    expect(plan.matches).toHaveLength(1);
  });

  it("avoids rematches while it can", () => {
    const { pairs } = playRound(8, 4);
    expect(new Set(pairs.flat()).size).toBe(16);
  });

  it("lets everyone sit out once before anyone does it twice", () => {
    const { sittingOut } = playRound(7, 7);
    expect([...sittingOut].sort()).toEqual(range(1, 7));
  });

  it("allows rematches with 4 players and 8 stages, but not twice in a row", () => {
    const { pairs } = playRound(4, 8);
    expect(new Set(pairs.slice(0, 3).flat()).size).toBe(6);
    for (let i = 1; i < pairs.length; i++) {
      expect(pairs[i].filter((pair) => pairs[i - 1].includes(pair))).toEqual([]);
    }
  });

  it("is fast with 64 players and 8 stages", () => {
    const start = performance.now();
    const { pairs } = playRound(64, 8);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(new Set(pairs.flat()).size).toBe(32 * 8);
  });

  it("handles every number of players, also with more stages than opponents", () => {
    for (let count = 4; count <= 20; count++) playRound(count, 12);
  });
});

describe("parseAmericanScore", () => {
  it("accepts scores that add up to 21", () => {
    expect(parseAmericanScore("13", "8")).toEqual({ ok: true, player1Games: 13, player2Games: 8 });
    expect(parseAmericanScore("21", "0")).toEqual({ ok: true, player1Games: 21, player2Games: 0 });
  });

  it.each([["13", "9"], ["21", "15"], ["22", "-1"], ["10.5", "10.5"], ["", "21"], [null, "21"], ["x", "8"]])(
    "rejects %s–%s",
    (a, b) => expect(parseAmericanScore(a, b).ok).toBe(false),
  );
});

describe("lastStartAt", () => {
  it("is the given number of minutes before the round ends", () => {
    const deadline = lastStartAt("2026-10-15", "20:00:00", 10);
    expect(deadline).toBe("2026-10-15 19:50");
    expect("2026-10-15 19:49" >= deadline).toBe(false);
    expect("2026-10-15 19:50" >= deadline).toBe(true);
  });

  it("handles an end time without seconds, and crossing the hour", () => {
    expect(lastStartAt("2026-10-15", "21:05", 12)).toBe("2026-10-15 20:53");
  });
});
