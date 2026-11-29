/**
 * The season: six weeks of rising difficulty (the six `RIVALS` rows; which
 * real team plays each week is `teams.ts` `scheduleFor`), stars per game and
 * the bests a finished game writes. Progress is derived from `save.bests`
 * only. Week keys are `w0…w5`; saves from the old fictional league (ids in
 * `OLD_IDS`) still count, and `backfillBests` copies them over once.
 */
import type { Rival } from "./types";

const lerp = (a: number, b: number, i: number) => a + ((b - a) * i) / 5;
const rival = (i: number, id: string, name: string): Rival => ({
  id,
  name,
  lag: lerp(0.4, 0.33, i),
  speed: lerp(0.92, 0.96, i),
  react: lerp(0.32, 0.25, i),
  hawk: lerp(0.6, 1.0, i),
  hold: lerp(3.6, 2.9, i),
  off: lerp(0.8, 1.35, i),
});

export const TEAM = "49ers";
export const RIVALS: readonly Rival[] = [
  rival(0, "w0", "Week 1"),
  rival(1, "w1", "Week 2"),
  rival(2, "w2", "Week 3"),
  rival(3, "w3", "Week 4"),
  rival(4, "w4", "Week 5"),
  rival(5, "w5", "The Championship"),
];
/** The old league's rival ids, by week. */
export const OLD_IDS = ["gulls", "foxes", "herons", "coyotes", "owls", "night-trains"] as const;
export const rivalIndex = (id: string) => Math.max(0, RIVALS.findIndex((r) => r.id === id));

export type Bests = Readonly<Record<string, number>> | undefined;
/** Rival i is open when i = 0 or rival i − 1 has been beaten. */
const held = (bests: Bests, kind: "wins" | "stars", i: number) => Math.max(bests?.[`football.${kind}.${RIVALS[i].id}`] ?? 0, bests?.[`football.${kind}.${OLD_IDS[i]}`] ?? 0);
export const unlocked = (bests: Bests, i: number) => i === 0 || held(bests, "wins", i - 1) >= 1;
export const starsHeld = (bests: Bests, i: number) => held(bests, "stars", i);
/** Once per mount: the week keys an old save implies ([key, value] to record as a max). */
export function backfillBests(bests: Bests): [string, number][] {
  const out: [string, number][] = [];
  for (let i = 0; i < RIVALS.length; i++)
    for (const kind of ["wins", "stars"] as const) {
      const old = bests?.[`football.${kind}.${OLD_IDS[i]}`] ?? 0;
      if (old > (bests?.[`football.${kind}.${RIVALS[i].id}`] ?? 0)) out.push([`football.${kind}.${RIVALS[i].id}`, old]);
    }
  return out;
}

/** ★ win · ★★ win with at most one turnover · ★★★ win by 14+ with no turnover. */
export function starsFor(won: boolean, margin: number, turnovers: number): number {
  if (!won) return 0;
  if (margin >= 14 && turnovers === 0) return 3;
  return turnovers <= 1 ? 2 : 1;
}

export type GameResult = { mode: "season" | "daily" | "exhibition"; rival: number; /** The opponent's team id (teams.ts), for `football.beat.<id>`. */ team?: string; us: number; them: number; won: boolean; td: number; picks: number; turnovers: number; yards: number };

/** Daily score: points + one per 20 yards gained. */
export const dailyScore = (r: Pick<GameResult, "us" | "yards">) => r.us + Math.floor(Math.max(0, r.yards) / 20);

/**
 * The bests to record for a finished game: [key, value, "max" | "count"].
 * `football.stars-total` and `football.season` are derived from `bests`
 * merged with this game's stars.
 */
export function bestsFor(r: GameResult, bests: Bests): [string, number, "max" | "count"][] {
  const out: [string, number, "max" | "count"][] = [];
  if (r.mode === "daily") {
    out.push(["football.daily", dailyScore(r), "max"]);
    out.push(["football.td", r.td, "max"]);
    return out;
  }
  if (r.won && r.team) out.push([`football.beat.${r.team}`, 1, "max"]);
  if (r.mode === "exhibition") {
    out.push(["football.td", r.td, "max"]);
    out.push(["football.points", r.us, "max"]);
    return out;
  }
  const id = RIVALS[r.rival].id;
  const stars = starsFor(r.won, r.us - r.them, r.turnovers);
  if (r.won) out.push([`football.wins.${id}`, 1, "count"]);
  out.push([`football.stars.${id}`, stars, "max"]);
  out.push(["football.td", r.td, "max"]);
  out.push(["football.points", r.us, "max"]);
  let total = 0,
    beaten = 0;
  for (let i = 0; i < RIVALS.length; i++) {
    total += Math.max(starsHeld(bests, i), i === r.rival ? stars : 0);
    if (held(bests, "wins", i) >= 1 || (i === r.rival && r.won)) beaten++;
  }
  out.push(["football.stars-total", total, "max"]);
  if (beaten === RIVALS.length) out.push(["football.season", 1, "max"]);
  // Winning The Championship finishes a season: the next one draws new opponents.
  if (r.won && r.rival === RIVALS.length - 1) out.push(["football.seasons", 1, "count"]);
  return out;
}
