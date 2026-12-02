import { describe, expect, it } from "vitest";

import { isWomensLeagueMember, planRoundByRanking, splitLeagues } from "./leagues";

type Player = {
  id: number;
  gender: string | null;
  wantsWomensLeague: boolean;
  isJunior?: boolean;
  active?: boolean;
  ranking: number | null;
  womenRanking: number | null;
};

const man = (id: number): Player => ({
  id,
  gender: "male",
  wantsWomensLeague: false,
  ranking: id,
  womenRanking: null,
});
const woman = (id: number, womenRanking: number): Player => ({
  id,
  gender: "female",
  wantsWomensLeague: true,
  ranking: id,
  womenRanking,
});
const ids = (groups: Player[][]) => groups.map((g) => g.map((p) => p.id));

describe("isWomensLeagueMember", () => {
  it("is true for an active woman who wants to play", () => {
    expect(isWomensLeagueMember(woman(1, 1))).toBe(true);
  });

  it("is false for men, paused players and women who have not ticked the box", () => {
    expect(isWomensLeagueMember({ ...man(1), wantsWomensLeague: true })).toBe(false);
    expect(isWomensLeagueMember({ ...woman(1, 1), active: false })).toBe(false);
    expect(isWomensLeagueMember({ ...woman(1, 1), wantsWomensLeague: false })).toBe(false);
  });

  it("is false for juniors", () => {
    expect(isWomensLeagueMember({ ...woman(1, 1), isJunior: true })).toBe(false);
  });
});

describe("splitLeagues", () => {
  it("gives the women their own league when at least 3 want it", () => {
    const players = [man(1), man(2), man(3), woman(4, 1), woman(5, 2), woman(6, 3)];
    const { open, women } = splitLeagues(players);
    expect(open.map((p) => p.id)).toEqual([1, 2, 3]);
    expect(women.map((p) => p.id)).toEqual([4, 5, 6]);
  });

  it("puts everyone in the open league with fewer than 3 women", () => {
    const players = [man(1), man(2), woman(3, 1), woman(4, 2)];
    const { open, women } = splitLeagues(players);
    expect(open).toHaveLength(4);
    expect(women).toHaveLength(0);
  });

  it("puts everyone in the open league when fewer than 3 would be left there", () => {
    const players = [man(1), man(2), woman(3, 1), woman(4, 2), woman(5, 3)];
    expect(splitLeagues(players).women).toHaveLength(0);
  });
});

describe("planRoundByRanking", () => {
  it("seeds each league by its own ranking", () => {
    const players = [woman(6, 1), man(3), woman(4, 3), man(1), woman(5, 2), man(2), man(7)];
    const plan = planRoundByRanking(players)!;
    expect(ids(plan.open)).toEqual([[1, 2, 3, 7]]);
    expect(ids(plan.women)).toEqual([[6, 5, 4]]);
  });

  it("splits 7 players into a group of 4 and a group of 3", () => {
    const plan = planRoundByRanking([1, 2, 3, 4, 5, 6, 7].map(man))!;
    expect(ids(plan.open)).toEqual([[1, 2, 3, 4], [5, 6, 7]]);
  });

  it("returns null when the players cannot be split into groups", () => {
    expect(planRoundByRanking([man(1), man(2), man(3)])).toBeNull();
    expect(planRoundByRanking([man(1), man(2)])).toBeNull();
  });
});
