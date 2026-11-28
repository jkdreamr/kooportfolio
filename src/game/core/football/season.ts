/**
 * The season: six fictional rivals in order, stars per game and the bests a
 * finished game writes. Progress is derived from `save.bests` only.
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

export const TEAM = "Lanterns";
export const RIVALS: readonly Rival[] = [
  rival(0, "gulls", "Gulls"),
  rival(1, "foxes", "Foxes"),
  rival(2, "herons", "Herons"),
  rival(3, "coyotes", "Coyotes"),
  rival(4, "owls", "Owls"),
  rival(5, "night-trains", "Night Trains"),
];
export const rivalIndex = (id: string) => Math.max(0, RIVALS.findIndex((r) => r.id === id));

export type Bests = Readonly<Record<string, number>> | undefined;
/** Rival i is open when i = 0 or rival i − 1 has been beaten. */
export const unlocked = (bests: Bests, i: number) => i === 0 || (bests?.[`football.wins.${RIVALS[i - 1].id}`] ?? 0) >= 1;
export const starsHeld = (bests: Bests, i: number) => bests?.[`football.stars.${RIVALS[i].id}`] ?? 0;

/** ★ win · ★★ win with at most one turnover · ★★★ win by 14+ with no turnover. */
export function starsFor(won: boolean, margin: number, turnovers: number): number {
  if (!won) return 0;
  if (margin >= 14 && turnovers === 0) return 3;
  return turnovers <= 1 ? 2 : 1;
}

export type GameResult = { mode: "season" | "daily"; rival: number; us: number; them: number; won: boolean; td: number; picks: number; turnovers: number; yards: number };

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
  const id = RIVALS[r.rival].id;
  const stars = starsFor(r.won, r.us - r.them, r.turnovers);
  if (r.won) out.push([`football.wins.${id}`, 1, "count"]);
  out.push([`football.stars.${id}`, stars, "max"]);
  out.push(["football.td", r.td, "max"]);
  out.push(["football.points", r.us, "max"]);
  let total = 0,
    beaten = 0;
  RIVALS.forEach((rv, i) => {
    const held = Math.max(starsHeld(bests, i), i === r.rival ? stars : 0);
    total += held;
    if ((bests?.[`football.wins.${rv.id}`] ?? 0) >= 1 || (i === r.rival && r.won)) beaten++;
  });
  out.push(["football.stars-total", total, "max"]);
  if (beaten === RIVALS.length) out.push(["football.season", 1, "max"]);
  return out;
}
