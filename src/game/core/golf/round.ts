/**
 * The whole round as data (PLAN_GOLF §4.10). The scene is a player of this:
 * a shot action runs `simulate` and stores the path; the scene plays it
 * back and reports `settled`. A finished round replays exactly from
 * seed + log.
 */
import { courseOf } from "./courses";
import { holeField } from "./terrain";
import { simulate } from "./simulate";
import { launchFor, puttScale } from "./shot";
import { dropPoint, isGreenside, lieAt, maxScore, scoreName, TAP_IN } from "./rules";
import { mulberry32, windFor, type Wind } from "./wind";
import type { CourseId, Hole, Lie, Outcome, ShotInput, ShotResult, Surface, Vec2 } from "./types";

export type Mode = "full" | "quick" | "practice" | "daily";
export type Phase = "intro" | "address" | "flight" | "rest" | "holed" | "card" | "done";
export type Ball = { x: number; y: number; z: number };

export type Player = {
  id: string;
  name: string;
  kind: "human" | "bot";
  seat: 0 | 1;
  ball: Ball;
  lie: Lie;
  /** Strokes on this hole, penalties included. */
  strokes: number;
  penalties: number;
  holed: boolean;
  /** Picked up at the maximum score. */
  picked: boolean;
  /** Where the last stroke was played from (stroke and distance). */
  prev: Vec2;
  /** Score per hole played (null = not yet). */
  card: (number | null)[];
  putts: number[];
};

export type ShotRecord = {
  hole: number;
  player: number;
  input: ShotInput;
  from: Ball;
  rest: Ball;
  outcome: Outcome;
  surface: Surface;
  /** Penalty strokes this shot cost. */
  penalty: number;
  /** Where the ball is played next if not from its rest (drop, re-tee). */
  next: Ball;
  tapIn: boolean;
  holed: boolean;
  picked: boolean;
  carry: number;
  total: number;
  mishit?: string;
  wind: Wind;
  /** One line for the HUD ("Fairway", "In the water: drop, +1"). */
  label: string;
};

export type Round = {
  course: CourseId;
  mode: Mode;
  seed: number;
  /** Hole indices into the course, in play order. */
  holes: readonly number[];
  pins: readonly (0 | 1 | 2)[];
  players: Player[];
  /** Index into `holes`. */
  hole: number;
  turn: number;
  phase: Phase;
  log: ShotRecord[];
  last: { record: ShotRecord; result: ShotResult } | null;
};

export type Action =
  | { type: "skipIntro" }
  | { type: "shot"; input: ShotInput }
  | { type: "settled" }
  | { type: "relief" }
  | { type: "next" };

export const holeOf = (r: Round): Hole => courseOf(r.course).holes[r.holes[r.hole]];
export const pinOf = (r: Round): Vec2 => holeOf(r).pins[r.pins[r.hole]];
export const parOf = (r: Round) => r.holes.reduce((sum, h) => sum + courseOf(r.course).holes[h].par, 0);

function teeBall(hole: Hole): Ball {
  return { x: hole.tee[0], y: 0, z: hole.tee[1] };
}
const aimTo = (from: { x: number; z: number }, to: Vec2) => Math.atan2(to[0] - from.x, -(to[1] - from.z));

function placeOnTee(r: Round) {
  const hole = holeOf(r);
  const pin = pinOf(r);
  for (const p of r.players) {
    p.ball = teeBall(hole);
    p.prev = [hole.tee[0], hole.tee[1]];
    p.lie = lieAt(hole, hole.tee[0], hole.tee[1], aimTo(p.ball, pin));
    p.strokes = 0;
    p.penalties = 0;
    p.holed = false;
    p.picked = false;
  }
}

export function newRound(o: {
  course: CourseId;
  mode: Mode;
  seed: number;
  holes: readonly number[];
  pins: readonly (0 | 1 | 2)[];
  players?: { id: string; name: string; kind?: "human" | "bot"; seat?: 0 | 1 }[];
}): Round {
  const players = (o.players ?? [{ id: "you", name: "You" }]).map(
    (p, i): Player => ({
      id: p.id,
      name: p.name,
      kind: p.kind ?? "human",
      seat: p.seat ?? (i ? 1 : 0),
      ball: { x: 0, y: 0, z: 0 },
      lie: { surface: "tee", up: 0, side: 0 },
      strokes: 0,
      penalties: 0,
      holed: false,
      picked: false,
      prev: [0, 0],
      card: o.holes.map(() => null),
      putts: o.holes.map(() => 0),
    }),
  );
  const r: Round = { ...o, players, hole: 0, turn: 0, phase: "intro", log: [], last: null };
  placeOnTee(r);
  return r;
}

/** Who plays next: honours on the tee, then farthest from the hole. */
function nextTurn(r: Round): number {
  const pin = pinOf(r);
  let best = -1,
    far = -1;
  r.players.forEach((p, i) => {
    if (p.holed) return;
    const d = Math.hypot(p.ball.x - pin[0], p.ball.z - pin[1]);
    if (d > far) {
      far = d;
      best = i;
    }
  });
  return best;
}

/** Everything about the stroke the player is about to hit. */
export function strokeContext(r: Round, input: Pick<ShotInput, "aim">) {
  const hole = holeOf(r);
  const pin = pinOf(r);
  const p = r.players[r.turn];
  const course = courseOf(r.course);
  const strokeIndex = r.log.filter((s) => s.hole === r.hole && s.player === r.turn).length;
  const wind = windFor(course.tuning, r.seed, r.holes[r.hole], strokeIndex, hole.bearing ?? 0);
  const rng = mulberry32((r.seed * 31 + r.hole * 977 + strokeIndex * 131 + r.turn * 7) >>> 0);
  const scatter = rng() * 2 - 1;
  const lie = lieAt(hole, p.ball.x, p.ball.z, input.aim, p.lie.plugged);
  const distance = Math.hypot(p.ball.x - pin[0], p.ball.z - pin[1]);
  return {
    hole,
    pin,
    player: p,
    course,
    wind,
    strokeIndex,
    launch: {
      tuning: course.tuning,
      lie,
      greenside: isGreenside(hole, p.ball.x, p.ball.z),
      scatter,
      puttScale: puttScale(distance),
    },
    distance,
  };
}

function outcomeLabel(rec: Omit<ShotRecord, "label">, distanceAfter: number, unitsYd: boolean): string {
  const unit = unitsYd ? "yd" : "m";
  const dist = Math.round(unitsYd ? distanceAfter / 0.9144 : distanceAfter);
  if (rec.picked) return "Picked up at the maximum score";
  if (rec.holed && rec.tapIn) return "Tapped in";
  if (rec.holed) return "In the hole!";
  if (rec.outcome === "water") return "In the water · drop, +1";
  if (rec.outcome === "penalty") return "In the creek · drop, +1";
  if (rec.outcome === "ob") return rec.next.x === rec.from.x && rec.next.z === rec.from.z ? "Out of bounds · replay, +1" : "Out of bounds · OB tee, lying 3";
  const names: Partial<Record<Surface, string>> = {
    green: "On the green",
    fringe: "Fringe",
    fairway: "Fairway",
    firstCut: "First cut",
    rough: "Rough",
    deep: "Deep rough",
    bunker: "Bunker",
    path: "Cart path",
    rock: "On the rocks",
    tee: "Tee",
  };
  const where = names[rec.surface] ?? "Rough";
  if (rec.surface === "green") return `${where} · ${distanceAfter < 10 ? `${distanceAfter.toFixed(1)} m` : `${Math.round(distanceAfter)} m`} to the hole`;
  return `${where} · ${dist} ${unit} to the pin`;
}

export function reduce(r: Round, a: Action): Round {
  switch (a.type) {
    case "skipIntro":
      return r.phase === "intro" ? { ...r, phase: "address", turn: nextTurn(r) } : r;
    case "shot": {
      if (r.phase !== "address") return r;
      const ctx = strokeContext(r, a.input);
      const { hole, pin, player, course } = ctx;
      const launch = launchFor(a.input, ctx.launch);
      const field = holeField(course, hole, pin);
      const result = simulate(field, player.ball.x, player.ball.z, launch, ctx.wind.x, ctx.wind.z);
      const from: Ball = { ...player.ball, y: field.height(player.ball.x, player.ball.z) };
      let strokes = player.strokes + 1;
      let penalty = 0;
      let next: Ball = { ...result.rest };
      let holed = result.outcome === "holed";
      let tapIn = false;
      const plugged = result.surface === "bunker" && result.landAngle > (50 * Math.PI) / 180 && Math.abs(result.land.x - result.rest.x) + Math.abs(result.land.z - result.rest.z) < 1;
      if (result.outcome === "water" || result.outcome === "penalty") {
        penalty = 1;
        const ref = result.crossing ?? { x: from.x, z: from.z };
        const [dx, dz] = dropPoint(hole, [ref.x, ref.z], pin);
        next = { x: dx, y: field.height(dx, dz), z: dz };
      } else if (result.outcome === "ob") {
        penalty = 1;
        if (course.tuning.obRule === "obTee" && hole.obTee && ctx.strokeIndex === 0 && player.strokes === 0) {
          penalty = 2;
          next = { x: hole.obTee[0], y: field.height(hole.obTee[0], hole.obTee[1]), z: hole.obTee[1] };
        } else next = { ...from };
      } else if (!holed) {
        const d = Math.hypot(result.rest.x - pin[0], result.rest.z - pin[1]);
        if (d < TAP_IN && (result.surface === "green" || result.surface === "fringe")) {
          tapIn = true;
          holed = true;
          strokes += 1;
        }
      }
      strokes += penalty;
      const max = maxScore(hole.par);
      let picked = false;
      if (!holed && strokes >= max) {
        picked = true;
        holed = true;
        strokes = max;
      }
      if (holed) strokes = Math.min(strokes, max);
      const rec: Omit<ShotRecord, "label"> = {
        hole: r.hole,
        player: r.turn,
        input: a.input,
        from,
        rest: result.rest,
        outcome: result.outcome,
        surface: result.surface,
        penalty,
        next,
        tapIn,
        holed,
        picked,
        carry: result.carry,
        total: result.total,
        mishit: launch.mishit,
        wind: ctx.wind,
      };
      const after = Math.hypot(next.x - pin[0], next.z - pin[1]);
      const record: ShotRecord = { ...rec, label: outcomeLabel(rec, after, course.tuning.units === "yd") };
      const players = r.players.slice();
      const p: Player = { ...player, card: player.card.slice(), putts: player.putts.slice() };
      p.strokes = strokes;
      p.penalties += penalty;
      p.prev = [from.x, from.z];
      p.ball = holed ? { x: pin[0], y: field.height(pin[0], pin[1]), z: pin[1] } : next;
      p.holed = holed;
      p.picked = picked;
      if (a.input.club === "P") p.putts[r.hole] += tapIn ? 2 : 1;
      else if (tapIn) p.putts[r.hole] += 1;
      p.lie = lieAt(hole, p.ball.x, p.ball.z, aimTo(p.ball, pin), plugged);
      if (holed) p.card[r.hole] = strokes;
      players[r.turn] = p;
      return { ...r, players, phase: "flight", log: [...r.log, record], last: { record, result } };
    }
    case "settled":
      if (r.phase !== "flight") return r;
      return { ...r, phase: r.players.every((p) => p.holed) ? "holed" : "rest" };
    case "relief": {
      if (r.phase !== "address") return r;
      const hole = holeOf(r);
      const pin = pinOf(r);
      const p = { ...r.players[r.turn] };
      const [x, z] = dropPoint(hole, [p.ball.x, p.ball.z], pin, ["fairway", "firstCut", "rough", "fringe", "deep"]);
      p.ball = { x, y: 0, z };
      p.strokes += 1;
      p.penalties += 1;
      p.lie = lieAt(hole, x, z, aimTo(p.ball, pin));
      const players = r.players.slice();
      players[r.turn] = p;
      if (p.strokes >= maxScore(hole.par)) {
        p.holed = p.picked = true;
        p.strokes = maxScore(hole.par);
        p.card = p.card.slice();
        p.card[r.hole] = p.strokes;
        return { ...r, players, phase: r.players.every((q, i) => (i === r.turn ? true : q.holed)) ? "holed" : "rest" };
      }
      return { ...r, players };
    }
    case "next": {
      if (r.phase === "rest") return { ...r, phase: "address", turn: nextTurn(r) };
      if (r.phase === "holed") return { ...r, phase: "card" };
      if (r.phase === "card") {
        if (r.hole + 1 >= r.holes.length) return { ...r, phase: "done" };
        const n: Round = { ...r, hole: r.hole + 1, phase: "intro", players: r.players.map((p) => ({ ...p })), last: null };
        placeOnTee(n);
        return n;
      }
      return r;
    }
  }
}

export const totalOf = (p: Player) => p.card.reduce<number>((s, v) => s + (v ?? 0), 0);
export const parThrough = (r: Round, p: Player) =>
  r.holes.reduce((s, h, i) => s + (p.card[i] !== null ? courseOf(r.course).holes[h].par : 0), 0);
export { scoreName };

/** Replays a round from its seed and shot log (tests, ghosts later). */
export function replay(start: Round, log: readonly ShotRecord[]): Round {
  let r = start;
  for (const rec of log) {
    while (r.phase !== "address" && r.phase !== "done") r = reduce(r, r.phase === "flight" ? { type: "settled" } : r.phase === "intro" ? { type: "skipIntro" } : { type: "next" });
    if (r.phase === "done") break;
    r = reduce(r, { type: "shot", input: rec.input });
  }
  return r;
}
