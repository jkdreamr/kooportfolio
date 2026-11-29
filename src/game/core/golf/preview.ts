/**
 * The limited aim hint (PLAN_GOLF §4.6) and the caddie's club suggestion.
 * The hint is a flush, 100%, no-wind shot on flat fairway: carry ring and
 * roll-out ring. It never includes wind, lie scatter, slope or the
 * player's shape error: the player adds those, as in real golf.
 */
import { CLUBS, CLUB, SHOT_TYPES } from "./clubs";
import { flatField, heightAt, surfaceAt } from "./terrain";
import { simulate } from "./simulate";
import { clubAllowed, launchFor } from "./shot";
import type { ClubId, CourseTuning, Hole, Lie, ShotType, Vec2 } from "./types";

export type Hint = {
  /** Flat-ground carry and total (m). */
  carry: number;
  total: number;
  apex: number;
  /** Arc in shot-local coordinates: [forward, up] pairs every sample. */
  arc: Float32Array;
};
const cache = new Map<string, Hint>();
const fields = new WeakMap<CourseTuning, ReturnType<typeof flatField>>();

/** The hint for a club and type (independent of where the ball is). */
export function hintFor(tuning: CourseTuning, club: ClubId, type: ShotType, shape = 0, lie?: Lie, greenside = false): Hint {
  const key = `${tuning.units}|${club}|${type}|${shape}|${lie?.surface ?? "fairway"}|${greenside}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let field = fields.get(tuning);
  if (!field) {
    field = flatField(tuning);
    fields.set(tuning, field);
  }
  const launch = launchFor(
    { club, type, shape, aim: 0, power: 1, contact: 0 },
    {
      tuning,
      lie: { surface: lie?.surface ?? "fairway", up: 0, side: 0, plugged: lie?.plugged },
      greenside,
      scatter: 0,
      puttScale: 0,
    },
  );
  const r = simulate(field, 0, 0, launch, 0, 0);
  // Forward distance along the launch direction, height above the start.
  const n = r.path.length / 3;
  const arc = new Float32Array(n * 2);
  const dx = Math.sin(launch.dir),
    dz = -Math.cos(launch.dir);
  for (let i = 0; i < n; i++) {
    arc[i * 2] = r.path[i * 3] * dx + r.path[i * 3 + 2] * dz;
    arc[i * 2 + 1] = r.path[i * 3 + 1];
  }
  const hint = { carry: r.carry, total: r.total, apex: r.apex, arc };
  cache.set(key, hint);
  return hint;
}

/** Full carry of a club and type at 100% (table carry × type × lie). */
export function nominalCarry(tuning: CourseTuning, club: ClubId, type: ShotType, lie?: Lie, greenside = false) {
  if (club === "P") return 0;
  return hintFor(tuning, club, type, 0, lie, greenside).carry;
}

/** Distance "plays as": straight-line plus the climb (or minus the drop). */
export function playsAs(hole: Hole, from: { x: number; z: number }, to: Vec2) {
  const d = Math.hypot(to[0] - from.x, to[1] - from.z);
  const dh = heightAt(hole, to[0], to[1]) - heightAt(hole, from.x, from.z);
  return { distance: d, elevation: dh, playsAs: Math.max(0, d + dh) };
}

/** The caddie's pick: the club and type whose full carry is nearest the
 * "plays as" distance (wind ignored), within what the lie allows. */
export function suggestClub(
  tuning: CourseTuning,
  hole: Hole,
  from: { x: number; z: number },
  to: Vec2,
  lie: Lie,
  greenside: boolean,
): { club: ClubId; type: ShotType } {
  if (lie.surface === "green") return { club: "P", type: "putt" };
  const pa = playsAs(hole, from, to);
  if (lie.surface === "fringe" && pa.distance < 14) return { club: "P", type: "putt" };
  let best: { club: ClubId; type: ShotType } = { club: "LW", type: "chip" };
  let bestErr = Infinity;
  for (const club of CLUBS) {
    if (club.id === "P" || !clubAllowed(club.id, lie)) continue;
    if (club.id === "D" && lie.surface !== "tee") continue;
    for (const type of club.types) {
      if (type === "punch" || type === "flop") continue;
      const carry = nominalCarry(tuning, club.id, type, lie, greenside);
      // Prefer a full swing when it is about as close.
      const err = Math.abs(carry - pa.playsAs) + (type === "full" ? 0 : 3);
      if (err < bestErr) {
        bestErr = err;
        best = { club: club.id, type };
      }
    }
  }
  // Off the tee on a long hole: driver when the green is out of reach.
  if (lie.surface === "tee" && pa.playsAs > CLUB.D.carry * 0.95) return { club: "D", type: "full" };
  return best;
}

/** Would the hinted carry point land in trouble? (amber ring). */
export function hintTrouble(hole: Hole, x: number, z: number) {
  const s = surfaceAt(hole, x, z);
  return s === "water" || s === "penalty" || s === "bunker" || s === "ob" || s === "deep";
}

export const typeName = (t: ShotType) => SHOT_TYPES[t].name;
