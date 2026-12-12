// American: korte kamper på 21 ballvekslinger, der de med flest poeng møtes i neste omgang.
// Ren logikk uten database. En omgang er ett sett med kamper der alle spiller høyst én kamp.

import { formatTime } from "./dates";

/** Ballvekslinger i en kamp. Poengene til de to spillerne blir alltid 21 til sammen. */
export const AMERICAN_POINTS = 21;
/** Poeng for å stå over, og til begge spillerne i en kamp som ikke ble spilt (ferdig). */
export const AMERICAN_BYE_POINTS = 11;
/** Standard for hvor mange minutter før rundens slutt den siste kampen kan startes. */
export const DEFAULT_LAST_START_MINUTES = 10;

/** Feltene heter det samme som i `matches`. I American er `player1Games` og `player2Games` poeng. */
export type AmericanMatch = {
  stage: number;
  player1Id: number;
  player2Id: number;
  player1Games: number | null;
  player2Games: number | null;
  /**
   * Kampen blir ikke spilt (ferdig), og begge får AMERICAN_BYE_POINTS. Har kampen et resultat,
   * gjelder resultatet. Uten resultat og uten dette regnes kampen som ikke ferdig ennå.
   */
  unplayed?: boolean;
};

export type AmericanStanding = {
  playerId: number;
  points: number;
  wins: number;
  losses: number;
  /** Omganger spilleren har stått over. */
  byes: number;
  /** Kamper som ikke ble spilt (ferdig). */
  unplayed: number;
  withdrawn: boolean;
};

export type AmericanStage = {
  /** Spiller-id-ene i hver kamp, fra toppen av tabellen og nedover. */
  matches: [number, number][];
  /** Den som står over ved oddetall, ellers null. */
  sittingOut: number | null;
};

/** Antall omganger admin kan velge når runden ikke spilles til tiden er ute. */
export const MIN_AMERICAN_STAGES = 2;
export const MAX_AMERICAN_STAGES = 8;
export const DEFAULT_AMERICAN_STAGES = 4;
/** Grensen for hvor mange minutter før rundens slutt fristen for å starte en kamp kan være. */
export const MAX_LAST_START_MINUTES = 60;

/**
 * Om en kamp regnes som ikke spilt, se AmericanMatch. Det gjør den når den ikke har resultat,
 * og runden er avsluttet, eller fristen gikk ut før kampen ble startet.
 */
export function isUnplayed(
  match: { player1Games: number | null; startedAt: Date | null },
  round: { finished: boolean; deadlinePassed: boolean },
): boolean {
  if (match.player1Games !== null) return false;
  return round.finished || (round.deadlinePassed && match.startedAt === null);
}

const hasPlayer = (m: AmericanMatch, id: number) => m.player1Id === id || m.player2Id === id;

/**
 * Tabellen, beste først: flest poeng, flest seire, innbyrdes oppgjør når bare to står likt,
 * og til slutt seed. `seeds` er alle deltakerne i rekkefølge etter ranking før runden.
 *
 * Den som ikke har kamp i en omgang, har stått over og får poeng for det. `withdrawn` sier
 * hvilken omgang en spiller trakk seg i. Fra og med den får spilleren ikke poeng for å stå over,
 * men alle poeng fra før beholdes, og også poengene fra en kamp som ble spilt i samme omgang.
 */
export function americanTable(
  seeds: number[],
  matches: AmericanMatch[],
  withdrawn: ReadonlyMap<number, number> = new Map(),
): AmericanStanding[] {
  const table = new Map<number, AmericanStanding>(
    seeds.map((id) => [
      id,
      { playerId: id, points: 0, wins: 0, losses: 0, byes: 0, unplayed: 0, withdrawn: withdrawn.has(id) },
    ]),
  );

  for (const m of matches) {
    const p1 = table.get(m.player1Id);
    const p2 = table.get(m.player2Id);
    if (!p1 || !p2) continue;
    if (m.player1Games !== null && m.player2Games !== null) {
      p1.points += m.player1Games;
      p2.points += m.player2Games;
      const [winner, loser] = m.player1Games > m.player2Games ? [p1, p2] : [p2, p1];
      winner.wins++;
      loser.losses++;
    } else if (m.unplayed) {
      for (const p of [p1, p2]) {
        p.points += AMERICAN_BYE_POINTS;
        p.unplayed++;
      }
    }
  }

  for (const stage of new Set(matches.map((m) => m.stage))) {
    const inStage = matches.filter((m) => m.stage === stage);
    for (const p of table.values()) {
      if (stage >= (withdrawn.get(p.playerId) ?? Infinity) || inStage.some((m) => hasPlayer(m, p.playerId))) continue;
      p.points += AMERICAN_BYE_POINTS;
      p.byes++;
    }
  }

  // Map beholder seed-rekkefølgen og sort er stabil, så like spillere står etter seed.
  const sorted = [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
  const tied = (a?: AmericanStanding, b?: AmericanStanding) =>
    a !== undefined && b !== undefined && a.points === b.points && a.wins === b.wins;
  for (let i = 0; i < sorted.length - 1; i++) {
    const onlyTwo =
      tied(sorted[i], sorted[i + 1]) && !tied(sorted[i - 1], sorted[i]) && !tied(sorted[i + 1], sorted[i + 2]);
    if (onlyTwo && headToHead(sorted[i].playerId, sorted[i + 1].playerId, matches) < 0) {
      [sorted[i], sorted[i + 1]] = [sorted[i + 1], sorted[i]];
    }
  }
  return sorted;
}

/** Seire for `a` minus seire for `b` i kampene mellom dem. De kan ha møttes flere ganger. */
function headToHead(a: number, b: number, matches: AmericanMatch[]): number {
  let balance = 0;
  for (const m of matches) {
    if (!hasPlayer(m, a) || !hasPlayer(m, b) || m.player1Games === null || m.player2Games === null) continue;
    const winner = m.player1Games > m.player2Games ? m.player1Id : m.player2Id;
    balance += winner === a ? 1 : -1;
  }
  return balance;
}

/**
 * Omgang 1: øvre mot nedre halvdel av rankingen. Med 8 spillere 1–5, 2–6, 3–7 og 4–8.
 * Ved oddetall står den lavest rangerte over.
 */
export function planFirstStage(seeds: number[]): AmericanStage {
  const half = Math.floor(seeds.length / 2);
  return {
    matches: seeds.slice(0, half).map((id, i) => [id, seeds[half + i]]),
    sittingOut: seeds.length % 2 === 1 ? seeds[seeds.length - 1] : null,
  };
}

/**
 * Neste omgang, ut fra tabellen (se americanTable) og alle kampene så langt. Nr. 1 møter nr. 2,
 * nr. 3 møter nr. 4 osv., men har to møttes før, brukes nærmeste motstander nedover. Går det
 * ikke opp uten omkamp, tillates det, men helst ikke mot motstanderen fra forrige omgang.
 *
 * Ved oddetall står den nederste over, blant dem som har stått over færrest ganger.
 * Spillere som har trukket seg, settes ikke opp.
 */
export function planNextStage(table: AmericanStanding[], matches: AmericanMatch[]): AmericanStage {
  const active = table.filter((p) => !p.withdrawn);
  let sittingOut: number | null = null;
  if (active.length % 2 === 1) {
    const fewest = Math.min(...active.map((p) => p.byes));
    sittingOut = active.findLast((p) => p.byes === fewest)!.playerId;
  }
  const players = active.map((p) => p.playerId).filter((id) => id !== sittingOut);

  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const lastStage = Math.max(0, ...matches.map((m) => m.stage));
  const meetings = new Map<string, number>();
  const previous = new Set<string>();
  for (const m of matches) {
    const pair = key(m.player1Id, m.player2Id);
    meetings.set(pair, (meetings.get(pair) ?? 0) + 1);
    if (m.stage === lastStage) previous.add(pair);
  }
  const met = (a: number, b: number) => meetings.get(key(a, b)) ?? 0;

  return {
    matches:
      pairUp(players, met, (a, b) => met(a, b) === 0) ??
      pairUp(players, met, (a, b) => !previous.has(key(a, b))) ??
      pairUp(players, met, () => true)!,
    sittingOut,
  };
}

/** Hvor mange par pairUp prøver før den gir opp, så oppsettet aldri henger med mange spillere. */
const MAX_PAIR_ATTEMPTS = 50_000;

/**
 * Setter opp par ovenfra. Hver spiller får motstanderen de har møtt færrest ganger, og blant
 * dem den nærmeste nedover. Går det ikke opp for resten, prøves den neste. Null hvis det ikke
 * finnes et oppsett der alle parene er tillatt, eller det ikke er funnet innen grensen.
 */
function pairUp(
  players: number[],
  met: (a: number, b: number) => number,
  allowed: (a: number, b: number) => boolean,
): [number, number][] | null {
  let attempts = 0;
  const search = (rest: number[]): [number, number][] | null => {
    if (rest.length === 0) return [];
    const [first, ...others] = rest;
    const candidates = others
      .filter((id) => allowed(first, id))
      .sort((a, b) => met(first, a) - met(first, b));
    for (const opponent of candidates) {
      if (++attempts > MAX_PAIR_ATTEMPTS) return null;
      const pairs = search(others.filter((id) => id !== opponent));
      if (pairs) return [[first, opponent], ...pairs];
    }
    return null;
  };
  return search(players);
}

/** Tolker poengene fra et skjema. Gir feilmelding hvis de ikke blir AMERICAN_POINTS til sammen. */
export function parseAmericanScore(
  player1: unknown,
  player2: unknown,
): { ok: true; player1Games: number; player2Games: number } | { ok: false; error: string } {
  // Number("") og Number(null) er 0, så tomme felt må stoppes for seg.
  const toPoints = (value: unknown) =>
    value === null || value === undefined || String(value).trim() === "" ? NaN : Number(value);
  const a = toPoints(player1);
  const b = toPoints(player2);
  if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= AMERICAN_POINTS)) {
    return { ok: false, error: `Fyll inn poeng fra 0 til ${AMERICAN_POINTS} for begge spillerne.` };
  }
  if (a + b !== AMERICAN_POINTS) {
    return { ok: false, error: `Poengene må bli ${AMERICAN_POINTS} til sammen, f.eks. 13–8.` };
  }
  return { ok: true, player1Games: a, player2Games: b };
}

/**
 * Fristen for å starte en kamp: `minutes` før runden slutter, på samme form som osloNow.
 * `osloNow() >= lastStartAt(...)` betyr at fristen har gått ut. `endsAt` er «20:00» eller «20:00:00».
 */
export function lastStartAt(date: string, endsAt: string, minutes: number): string {
  // Regnes som UTC, så sommertid ikke påvirker klokkeslettet.
  const end = new Date(`${date}T${formatTime(endsAt)}:00Z`);
  return new Date(end.getTime() - minutes * 60_000).toISOString().slice(0, 16).replace("T", " ");
}
