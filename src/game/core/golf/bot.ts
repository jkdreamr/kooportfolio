/**
 * Golf bots (PLAN_GOLF §8.2): decision policies plus seeded execution noise
 * on (power, contact). Used to tune the courses now and as opponents later.
 *  - sensible: plays to a safe target, allows for wind and elevation by
 *    searching the sim (≤ 24 candidate shots), reads break.
 *  - steady: club by "plays as", aims at the green middle, half the wind.
 *  - beginner: club by raw distance, aims at the pin, ignores wind and break.
 */
import { CLUB, CLUBS } from "./clubs";
import { holeField, holeLength, stationOf, surfaceAt } from "./terrain";
import { simulate } from "./simulate";
import { clubAllowed, launchFor, NO_PRESS_CONTACT } from "./shot";
import { stimpDecel } from "./ground";
import { nominalCarry, playsAs, suggestClub } from "./preview";
import { strokeContext, type Round } from "./round";
import type { ClubId, Hole, ShotInput, ShotType, Surface, Vec2 } from "./types";

export type Policy = "sensible" | "steady" | "beginner";
export const POLICIES: readonly Policy[] = ["sensible", "steady", "beginner"];
/** Execution noise: power σ, contact σ (windows), the share of swings
 * with no third press, and alignment σ (degrees; a human's aim steps and
 * set-up are not perfect either). */
const NOISE: Record<Policy, { power: number; contact: number; miss: number; aim: number; putt: number; puttAim: number }> = {
  sensible: { power: 0.055, contact: 0.22, miss: 0, aim: 2.3, putt: 0.05, puttAim: 1.7 },
  steady: { power: 0.06, contact: 0.52, miss: 0, aim: 2.8, putt: 0.07, puttAim: 2.3 },
  beginner: { power: 0.08, contact: 0.65, miss: 0.06, aim: 2.5, putt: 0.07, puttAim: 2 },
};

/** Standard normal from a uniform rng. */
export function gauss(rng: () => number) {
  const u = Math.max(1e-9, rng()),
    v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Expected strokes to hole out from a spot (a strokes-gained baseline). */
export function expectedStrokes(surface: Surface, d: number, greenside = false): number {
  if (surface === "cup") return 0;
  if (surface === "green") return d < 0.25 ? 1 : 1 + 1.1 * (1 - Math.exp(-d / 3.2)) + 0.012 * d;
  if (surface === "fringe") return 1.15 + 1.1 * (1 - Math.exp(-d / 3.5)) + 0.014 * d;
  const base = 2.35 + 0.004 * d + 0.0000035 * d * d - (d < 30 ? (30 - d) * 0.012 : 0);
  switch (surface) {
    case "fairway":
    case "tee":
      return base;
    case "firstCut":
      return base + 0.07;
    case "rough":
    case "path":
    case "rock":
      return base + 0.25;
    case "deep":
      return base + 0.6;
    case "bunker":
      return base + (greenside ? 0.3 : 0.4);
    case "water":
    case "penalty":
      return base + 1.3;
    case "ob":
      return base + 2.2;
  }
}

const aimTo = (from: { x: number; z: number }, to: Vec2) => Math.atan2(to[0] - from.x, -(to[1] - from.z));
const DEG = Math.PI / 180;

type Plan = Omit<ShotInput, "contact"> & { contact?: number };

function putt(r: Round, policy: Policy): Plan {
  const ctx = strokeContext(r, { aim: 0 });
  const { hole, pin, player, course } = ctx;
  const field = holeField(course, hole, pin);
  const scale = ctx.launch.puttScale;
  const d = ctx.distance;
  const straight = aimTo(player.ball, pin);
  // Everyone sees uphill and downhill: the climb, in flat-green metres.
  const climb = (field.height(pin[0], pin[1]) - field.height(player.ball.x, player.ball.z)) * (9.81 / stimpDecel(course.tuning.greenStimp)) * 0.7;
  const flat = Math.min(1, Math.max((d * 0.4) / scale, (d + 0.4 + climb) / scale));
  let aim = straight;
  let power = flat;
  if (policy !== "beginner") {
    // Read the green: correct line and pace from where trial putts finish.
    for (let k = 0; k < 7; k++) {
      const launch = launchFor({ club: "P", type: "putt", shape: 0, aim, power, contact: 0 }, ctx.launch);
      const res = simulate({ ...field, pin: null }, player.ball.x, player.ball.z, launch);
      // Where the ball crossed the cup's distance, and where it ended.
      let cross: [number, number] | null = null;
      for (let i = 0; i < res.path.length; i += 3) {
        const px = res.path[i],
          pz = res.path[i + 2];
        if (Math.hypot(px - player.ball.x, pz - player.ball.z) >= d) {
          cross = [px, pz];
          break;
        }
      }
      const restD = Math.hypot(res.rest.x - player.ball.x, res.rest.z - player.ball.z);
      const target = d + 0.4;
      power = Math.min(1, Math.max(0.02, power * Math.sqrt(target / Math.max(0.05, restD))));
      if (cross) {
        const want = aimTo(player.ball, pin);
        const got = aimTo(player.ball, cross);
        let err = want - got;
        err = Math.atan2(Math.sin(err), Math.cos(err));
        aim += err;
      }
    }
    if (policy === "steady") {
      // Half a read: part of the break and of the pace.
      aim = straight + (aim - straight) * 0.6;
      power = flat + (power - flat) * 0.6;
    }
  }
  return { club: "P", type: "putt", shape: 0, aim, power };
}

/** A layup or driving target: the furthest centreline point the club
 * reaches that sits on short grass, clear of hazards. */
function lineTarget(hole: Hole, from: { x: number; z: number }, reach: number): Vec2 {
  const L = holeLength(hole);
  const s0 = stationOf(hole, from.x, from.z).s;
  let best: Vec2 = [hole.green.x, hole.green.z];
  for (let s = Math.min(L, s0 + reach); s > s0 + 20; s -= 4) {
    const p = pointAt(hole, s);
    const surf = surfaceAt(hole, p[0], p[1]);
    if (Math.hypot(p[0] - from.x, p[1] - from.z) > reach + 1) continue;
    if (surf === "fairway" || surf === "green" || surf === "fringe") return p;
    best = p;
  }
  return best;
}
function pointAt(hole: Hole, s: number): Vec2 {
  let acc = 0;
  for (let i = 0; i + 1 < hole.line.length; i++) {
    const [ax, az] = hole.line[i],
      [bx, bz] = hole.line[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    if (acc + l >= s || i + 2 === hole.line.length) {
      const u = Math.min(1, Math.max(0, (s - acc) / l));
      return [ax + (bx - ax) * u, az + (bz - az) * u];
    }
    acc += l;
  }
  return [hole.green.x, hole.green.z];
}

/** Candidate full shots for the sensible bot, evaluated by the sim. */
function sensibleShot(r: Round): Plan {
  const probe = strokeContext(r, { aim: 0 });
  const { hole, pin, player, course } = probe;
  const field = holeField(course, hole, pin);
  const from = player.ball;
  const tuning = course.tuning;
  const lie = probe.launch.lie;
  const gs = probe.launch.greenside;
  const toPin = playsAs(hole, from, pin);
  // Longest allowed club's reach decides between going at it and laying up.
  const options: { club: ClubId; type: ShotType; carry: number }[] = [];
  for (const c of CLUBS) {
    if (c.id === "P" || !clubAllowed(c.id, lie)) continue;
    if (c.id === "D" && lie.surface !== "tee") continue;
    for (const t of c.types) if (t !== "flop" && t !== "punch") options.push({ club: c.id, type: t, carry: nominalCarry(tuning, c.id, t, lie, gs) });
  }
  const longest = Math.max(...options.map((o) => o.carry));
  const going = toPin.playsAs <= longest * 1.04;
  const targets: Vec2[] = going ? [pin, [hole.green.x, hole.green.z]] : [lineTarget(hole, from, longest * 1.05)];
  let best: Plan | null = null,
    bestE = Infinity,
    sims = 0;
  for (const target of targets) {
    const pa = playsAs(hole, from, target);
    // Up to three clubs that reach without forcing: power 0.8–1.0.
    const picks = options
      .filter((o) => o.carry >= pa.playsAs * (going ? 0.9 : 0.85) || o.carry === longest)
      .sort((a, b) => a.carry - b.carry)
      .slice(0, 3);
    for (const o of picks) {
      let aim = aimTo(from, target);
      let power = Math.min(1, pa.playsAs / Math.max(1, o.carry));
      for (let k = 0; k < 3 && sims < 24; k++, sims++) {
        const input: ShotInput = { club: o.club, type: o.type, shape: 0, aim, power, contact: 0 };
        const res = simulate(field, from.x, from.z, launchFor(input, probe.launch), probe.wind.x, probe.wind.z);
        // Rest relative to the target: correct aim and power.
        const dT = Math.hypot(target[0] - from.x, target[1] - from.z);
        const want = aimTo(from, target),
          got = aimTo(from, [res.rest.x, res.rest.z]);
        let err = Math.atan2(Math.sin(want - got), Math.cos(want - got));
        const reached = Math.hypot(res.rest.x - from.x, res.rest.z - from.z);
        const pin2 = Math.hypot(res.rest.x - pin[0], res.rest.z - pin[1]);
        const surf = res.outcome === "holed" ? "cup" : res.outcome === "rest" ? res.surface : res.outcome === "ob" ? "ob" : "water";
        let e = expectedStrokes(surf, pin2, true);
        // Risk: trouble around the landing spot within a typical miss.
        const spread = Math.max(4, res.carry * 0.05);
        for (const [ox, oz] of [
          [spread, 0],
          [-spread, 0],
          [0, spread],
          [0, -spread],
        ]) {
          const s = surfaceAt(hole, res.land.x + ox, res.land.z + oz);
          if (s === "water" || s === "penalty") e += 0.22;
          else if (s === "ob") e += 0.3;
          else if (s === "bunker") e += 0.05;
        }
        if (e < bestE) {
          bestE = e;
          best = input;
        }
        if (Math.abs(err) < 0.002 && Math.abs(reached - dT) < 1.5) break;
        err = Math.max(-0.2, Math.min(0.2, err));
        aim += err;
        power = Math.min(1, Math.max(0.05, power * Math.pow(dT / Math.max(1, reached), 1 / 1.8)));
      }
    }
  }
  return best ?? { club: "7i", type: "full", shape: 0, aim: aimTo(from, pin), power: 1 };
}

function simpleShot(r: Round, policy: Policy): Plan {
  const probe = strokeContext(r, { aim: 0 });
  const { hole, pin, player, course } = probe;
  const from = player.ball;
  const tuning = course.tuning;
  const lie = probe.launch.lie;
  const gs = probe.launch.greenside;
  const green: Vec2 = policy === "steady" ? [hole.green.x, hole.green.z] : pin;
  let target = green;
  const raw = Math.hypot(green[0] - from.x, green[1] - from.z);
  const dist = policy === "steady" ? playsAs(hole, from, green).playsAs : raw;
  const longest = lie.surface === "tee" ? nominalCarry(tuning, "D", "full") : nominalCarry(tuning, lie.surface === "deep" || lie.surface === "bunker" ? "4i" : "3W", "full", lie, gs);
  if (dist > longest * 1.05 && policy === "steady") target = lineTarget(hole, from, longest);
  const pick = suggestClub(tuning, hole, from, target, lie, gs);
  let club = pick.club,
    type = pick.type;
  if (policy === "beginner") {
    // Raw distance; the longest club when out of range.
    let bestErr = Infinity;
    for (const c of CLUBS) {
      if (c.id === "P" || !clubAllowed(c.id, lie) || (c.id === "D" && lie.surface !== "tee")) continue;
      const carry = nominalCarry(tuning, c.id, "full", lie, gs);
      const err = Math.abs(carry - dist) + (carry < dist ? 0 : 2);
      if (err < bestErr) {
        bestErr = err;
        club = c.id;
        type = "full";
      }
    }
    if (dist < nominalCarry(tuning, "LW", "full")) {
      club = "SW";
      type = dist < 30 ? "chip" : "pitch";
    }
  }
  if (club === "P") return putt(r, policy);
  const carry = nominalCarry(tuning, club, type, lie, gs);
  const want = policy === "steady" ? playsAs(hole, from, target).playsAs : Math.hypot(target[0] - from.x, target[1] - from.z);
  // Everyone knows a chip runs about as far as it flies, a pitch a little.
  const runs = type === "chip" ? 0.55 : type === "pitch" ? 0.88 : 1;
  const power = Math.min(1, (want * runs) / Math.max(1, carry));
  let aim = aimTo(from, target);
  if (policy === "steady") {
    // Half the wind: one trial shot, half its sideways miss corrected.
    const field = holeField(course, hole, pin);
    const input: ShotInput = { club, type, shape: 0, aim, power, contact: 0 };
    const res = simulate(field, from.x, from.z, launchFor(input, probe.launch), probe.wind.x, probe.wind.z);
    const got = aimTo(from, [res.land.x, res.land.z]);
    const err = Math.atan2(Math.sin(aim - got), Math.cos(aim - got));
    aim += Math.max(-0.15, Math.min(0.15, err)) * 0.5;
  }
  return { club, type, shape: 0, aim, power };
}

/** The bot's intended shot (no execution noise). */
export function botPlan(r: Round, policy: Policy): Plan {
  const lie = strokeContext(r, { aim: 0 }).launch.lie;
  // On the green, and from the fringe, everyone putts.
  if (lie.surface === "green" || lie.surface === "fringe") return putt(r, policy);
  return policy === "sensible" ? sensibleShot(r) : simpleShot(r, policy);
}

/** The bot's shot with its execution noise. */
export function botShot(r: Round, policy: Policy, rng: () => number): ShotInput {
  const plan = botPlan(r, policy);
  const n = NOISE[policy];
  const putting = plan.club === "P";
  const power = Math.max(0.02, Math.min(putting ? 1 : 1.1, plan.power + gauss(rng) * (putting ? n.putt : n.power)));
  let contact = putting ? 0 : gauss(rng) * n.contact;
  if (!putting && rng() < n.miss) contact = NO_PRESS_CONTACT;
  const aim = plan.aim + gauss(rng) * (putting ? n.puttAim : n.aim) * DEG;
  return { ...plan, aim, power, contact } as ShotInput;
}

export const clubName = (id: ClubId) => CLUB[id].name;
export { DEG };
