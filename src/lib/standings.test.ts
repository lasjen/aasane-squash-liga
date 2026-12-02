import { describe, expect, it } from "vitest";

import { groupStandings, limitRise, newRanking, newRankingKeeping, resultOrder } from "./standings";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Kamp der `winner` slo `loser` 2–0. */
const match = (number: number, winner: number, loser: number) => ({
  number,
  player1Id: winner,
  player2Id: loser,
  player1Games: 2,
  player2Games: 0,
  winnerId: winner,
});

describe("groupStandings", () => {
  it("ranks a group of 4 by the final and the consolation match", () => {
    const matches = [match(1, 1, 4), match(2, 3, 2), match(3, 3, 1), match(4, 4, 2)];
    expect(groupStandings([1, 2, 3, 4], matches).map((s) => s.playerId)).toEqual([3, 1, 4, 2]);
  });

  it("ranks a group of 3 by wins, and falls back to seed when nothing is played", () => {
    const matches = [match(1, 2, 1), match(2, 2, 3), match(3, 3, 1)];
    expect(groupStandings([1, 2, 3], matches).map((s) => s.playerId)).toEqual([2, 3, 1]);
    expect(groupStandings([1, 2, 3], []).map((s) => s.playerId)).toEqual([1, 2, 3]);
  });
});

describe("resultOrder", () => {
  it("swaps the last of a group with the winner of the group below", () => {
    expect(resultOrder([["a1", "a2", "a3", "a4"], ["b1", "b2", "b3"]])).toEqual([
      "a1", "a2", "a3", "b1", "a4", "b2", "b3",
    ]);
  });
});

describe("newRanking", () => {
  it("lets participants swap places by result when everyone played", () => {
    expect(newRanking([1, 2, 3, 4], [2, 1, 4, 3])).toEqual([2, 1, 4, 3]);
  });

  it("moves absent players 2 places down", () => {
    // Nr. 1 og 2 var borte. Deltakerne 3–6 fyller plassene som blir igjen.
    expect(newRanking(range(1, 6), [3, 4, 5, 6])).toEqual([3, 4, 1, 2, 5, 6]);
  });

  it("places participants without ranking at the bottom before distributing", () => {
    expect(newRanking([1, 2, 3], [9, 1, 2, 3])).toEqual([9, 1, 2, 3]);
  });
});

describe("limitRise", () => {
  it("keeps the proposed order when nobody rises too far", () => {
    expect(limitRise([1, 2, 3, 4], [2, 1, 4, 3], 5)).toEqual([2, 1, 4, 3]);
  });

  it("stops a player at the limit and fills the places above with the others", () => {
    expect(limitRise(range(1, 8), [8, 1, 2, 3, 4, 5, 6, 7], 5)).toEqual([1, 2, 8, 3, 4, 5, 6, 7]);
  });

  it("leaves fixed players where they are", () => {
    const result = limitRise(range(1, 8), [8, 1, 2, 3, 4, 5, 6, 7], 2, new Set([3]));
    expect(result.indexOf(3)).toBe(3);
    expect(result.indexOf(8)).toBe(5);
  });
});

describe("newRankingKeeping", () => {
  const ranked = range(1, 20);

  it("limits the rise to maxRise places", () => {
    // Bare 9–12 spilte, og nr. 12 vant.
    expect(newRankingKeeping(ranked, [12, 9, 10, 11], new Set(), 5)).toEqual([
      1, 2, 3, 9, 4, 5, 12, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);
  });

  it("is unlimited by default", () => {
    expect(newRankingKeeping(ranked, [12, 9, 10, 11], new Set()).slice(0, 4)).toEqual([12, 9, 1, 2]);
  });

  it("lets the top ranked winner keep first place", () => {
    const order = newRankingKeeping(range(1, 12), [1, 4, 5, 6, 7, 8, 9, 10, 11, 12], new Set(), 5);
    expect(order).toEqual([1, 4, 5, 2, 3, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("limits a new player without ranking to maxRise places from the bottom", () => {
    const order = newRankingKeeping(ranked, [99, ...ranked], new Set(), 5);
    expect(order.indexOf(99) + 1).toBe(16);
  });

  it("keeps the players in `kept` in their place", () => {
    const order = newRankingKeeping(range(1, 8), [5, 6, 7, 8], new Set([2]), 5);
    expect(order.indexOf(2)).toBe(1);
    expect([...order].sort((a, b) => a - b)).toEqual(range(1, 8));
  });
});
