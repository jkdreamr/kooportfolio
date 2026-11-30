/**
 * The golf scene's state: the round (core/golf/round.ts, pure) plus what
 * the player has chosen at address (club, type, shape, aim) and the live
 * meter. The HUD subscribes to this store; the 3D scene reads it in
 * useFrame. Every action is a plain function so keys, buttons, touch, QA
 * and the tutorial all drive the same path.
 */
import { create } from "zustand";
import { CLUB, CLUBS, clubIndex } from "../../core/golf/clubs";
import { courseOf } from "../../core/golf/courses";
import { hintFor, playsAs, suggestClub } from "../../core/golf/preview";
import { clubAllowed, idleMeter, meterCancel, meterPress, meterTick, windowFactor, type Meter } from "../../core/golf/shot";
import { holeOf, newRound, pinOf, reduce, strokeContext, type Mode, type Round } from "../../core/golf/round";
import { holeLength, stationOf, surfaceAt } from "../../core/golf/terrain";
import type { ClubId, CourseId, ShotType, Vec2 } from "../../core/golf/types";

export type GolfView = "sheet" | "play";
export type MeterSpeed = "standard" | "relaxed";

export type GolfState = {
  view: GolfView;
  course: CourseId;
  round: Round | null;
  club: ClubId;
  type: ShotType;
  shape: number;
  /** Aim bearing in the hole frame. */
  aim: number;
  meter: Meter;
  speed: MeterSpeed;
  /** performance.now() when the current phase (or playback) began. */
  since: number;
  /** One line under the ball ("Fairway · 142 yd to the pin"). */
  label: string;
  overview: boolean;
  paused: boolean;
  rules: boolean;
  /** First-round tutorial: 1 aim, 2 club, 3 swing, 4 green; 0 off. */
  tut: number;
  /** Polite screen-reader line. */
  announce: string;
  /** Last mishit / contact name ("Pure", "Thin"). */
  strike: string;
};

const first = idleMeter(1, 100, false);
/** Presses this soon after address appears don't start the meter. */
export const ADDRESS_GRACE_MS = 450;
export const useGolf = create<GolfState>(() => ({
  view: "sheet",
  course: "stanford",
  round: null,
  club: "D",
  type: "full",
  shape: 0,
  aim: 0,
  meter: first,
  speed: "standard",
  since: 0,
  label: "",
  overview: false,
  paused: false,
  rules: false,
  tut: 0,
  announce: "",
  strike: "",
}));

const now = () => (typeof performance === "undefined" ? 0 : performance.now());
const aimTo = (from: { x: number; z: number }, to: Vec2) => Math.atan2(to[0] - from.x, -(to[1] - from.z));

/** Course units for distances (yards at The Foothills, metres in Korea). */
export function distText(course: CourseId, metres: number, digits = 0) {
  const yd = courseOf(course).tuning.units === "yd";
  const v = yd ? metres / 0.9144 : metres;
  return `${v.toFixed(digits)} ${yd ? "yd" : "m"}`;
}
export const unitsOf = (course: CourseId) => courseOf(course).tuning.units;
export function windText(course: CourseId, ms: number) {
  return unitsOf(course) === "yd" ? `${Math.round(ms * 2.237)} mph` : `${ms.toFixed(1)} m/s`;
}

/** The point on the centreline a club reaches (tee shots on doglegs aim
 * down the fairway, not at a flag behind trees). */
function lineAim(round: Round, from: { x: number; z: number }, reach: number) {
  const hole = holeOf(round);
  const s0 = stationOf(hole, from.x, from.z).s;
  const L = holeLength(hole);
  const s = Math.min(L, s0 + reach);
  let acc = 0;
  for (let i = 0; i + 1 < hole.line.length; i++) {
    const [ax, az] = hole.line[i],
      [bx, bz] = hole.line[i + 1];
    const l = Math.hypot(bx - ax, bz - az);
    if (acc + l >= s || i + 2 === hole.line.length) {
      const u = Math.min(1, Math.max(0, (s - acc) / l));
      return [ax + (bx - ax) * u, az + (bz - az) * u] as Vec2;
    }
    acc += l;
  }
  return pinOf(round);
}

function meterFor(round: Round, club: ClubId, speed: MeterSpeed, tut: number): Meter {
  const ctx = strokeContext(round, { aim: 0 });
  const putt = club === "P";
  let window = putt ? 0 : CLUB[club].window * windowFactor(ctx.launch.lie, club, ctx.launch.greenside);
  if (club === "D" && ctx.launch.lie.surface !== "tee") window *= 0.75;
  const period = tut === 3 ? 1.6 : speed === "relaxed" ? 1.4 : 1;
  return idleMeter(period, window, putt);
}

/** Sets up address for whoever plays next: the caddie's club and aim. */
function toAddress(round: Round, announce = true) {
  const s = useGolf.getState();
  const p = round.players[round.turn];
  const hole = holeOf(round);
  const pin = pinOf(round);
  const ctx = strokeContext(round, { aim: aimTo(p.ball, pin) });
  const pick = suggestClub(ctx.course.tuning, hole, p.ball, pin, ctx.launch.lie, ctx.launch.greenside);
  let aim = aimTo(p.ball, pin);
  if (pick.club !== "P") {
    const reach = hintFor(ctx.course.tuning, pick.club, pick.type, 0, ctx.launch.lie, ctx.launch.greenside).total;
    const toPin = Math.hypot(pin[0] - p.ball.x, pin[1] - p.ball.z);
    if (reach < toPin - 25) aim = aimTo(p.ball, lineAim(round, p.ball, reach));
  }
  let tut = s.tut;
  if (tut === 4 && pick.club !== "P") tut = 3;
  if (tut && tut < 4 && pick.club === "P") tut = 4;
  useGolf.setState({
    round,
    club: pick.club,
    type: pick.type,
    shape: 0,
    aim,
    tut,
    meter: meterFor(round, pick.club, s.speed, tut),
    since: now(),
    overview: false,
    announce: announce ? addressLine(round, pick.club) : s.announce,
  });
}

function addressLine(round: Round, club: ClubId) {
  const p = round.players[round.turn];
  const pin = pinOf(round);
  const hole = holeOf(round);
  const d = playsAs(hole, p.ball, pin);
  const lie = surfaceAt(hole, p.ball.x, p.ball.z);
  return `Stroke ${p.strokes + 1}. ${lie === "green" ? `${d.distance.toFixed(1)} metres to the hole` : `${distText(round.course, d.distance)} to the pin`}. ${CLUB[club].name}.`;
}

/* ------------------------------------------------------------ actions */
export function startRound(o: { course: CourseId; mode: Mode; hole?: number; seed?: number; pin?: 0 | 1 | 2; pins?: (0 | 1 | 2)[]; tutorial?: boolean }) {
  const c = courseOf(o.course);
  const holes = o.mode === "full" ? c.holes.map((_, i) => i) : o.mode === "quick" ? [0, 1, 2].filter((i) => i < c.holes.length) : [o.hole ?? 0];
  const seed = o.seed ?? (((Date.now() & 0x7fffffff) % 1000003) + 1);
  const pins = o.pins ?? holes.map((_, i) => o.pin ?? (((seed >>> (i * 2)) % 3) as 0 | 1 | 2));
  const round = newRound({ course: o.course, mode: o.mode, seed, holes, pins });
  useGolf.setState({
    view: "play",
    course: o.course,
    round,
    since: now(),
    label: "",
    overview: false,
    paused: false,
    rules: false,
    strike: "",
    tut: o.tutorial ? 1 : 0,
    announce: `${c.name}. Hole ${holes[0] + 1}, ${c.holes[holes[0]].name}, par ${c.holes[holes[0]].par}.`,
  });
}

export function skipIntro() {
  const r = useGolf.getState().round;
  if (!r || r.phase !== "intro") return;
  toAddress(reduce(r, { type: "skipIntro" }));
}

/** A meter press at time stamp t (ms, event.timeStamp / performance.now). */
export function press(t: number) {
  const s = useGolf.getState();
  const r = s.round;
  if (!r || s.paused || s.view !== "play") return;
  if (r.phase === "intro") return skipIntro();
  if (r.phase === "card") return next();
  // Skips the ride to the ball (and the rest beat).
  if (r.phase === "rest") return next();
  // Fast-forward a ball in flight to where it stops (not on the swing's
  // own last press).
  if (r.phase === "flight") return void (t - s.since > 600 && settled());
  if (r.phase !== "address" || s.overview) return;
  // A press meant to skip the fly-over or a card must not start a swing:
  // the first press counts only once address has been up for a moment.
  if (s.meter.phase === "idle" && t - s.since < ADDRESS_GRACE_MS) return;
  const m = meterPress(s.meter, t);
  useGolf.setState({ meter: m, tut: s.tut && s.tut < 3 ? 3 : s.tut });
  if (m.phase === "done") commit(m);
}

/** Frame tick of a live meter (turn at the top; give up on press 3). */
export function tickMeter(t: number) {
  const s = useGolf.getState();
  if (s.meter.phase !== "up" && s.meter.phase !== "down") return;
  if (s.paused) return;
  const m = meterTick(s.meter, t);
  if (m !== s.meter) {
    useGolf.setState({ meter: m });
    if (m.phase === "done") commit(m);
  }
}

/** Practice only: the round as it stood before the last stroke (mulligan). */
let beforeShot: Round | null = null;
export const canMulligan = (r: Round | null) => !!r && r.mode === "practice" && !!beforeShot && beforeShot.hole === r.hole;
/** Practice: take the last stroke back and play it again (no penalty). */
export function mulligan() {
  const r = useGolf.getState().round;
  if (!canMulligan(r) || !beforeShot) return;
  const back = beforeShot;
  beforeShot = null;
  useGolf.setState({ paused: false });
  toAddress(back);
}

function commit(m: Meter) {
  const s = useGolf.getState();
  const r = s.round;
  if (!r || r.phase !== "address") return;
  beforeShot = r;
  const input = { club: s.club, type: s.club === "P" ? ("putt" as const) : s.type, shape: s.club === "P" ? 0 : s.shape, aim: s.aim, power: m.power, contact: m.contact };
  const nr = reduce(r, { type: "shot", input });
  const strike =
    nr.last?.record.mishit ?? (s.club === "P" ? "" : Math.abs(m.contact) <= 0.2 ? "Pure" : m.contact < 0 ? (m.contact < -0.6 ? "Pulled" : "A touch early") : m.contact > 0.6 ? "Pushed" : "A touch late");
  useGolf.setState({ round: nr, since: now(), label: "", strike, meter: { ...m } });
}

/** Esc or Back: puts the club down before press 2 (no stroke). */
export function cancelSwing() {
  const s = useGolf.getState();
  const m = meterCancel(s.meter);
  if (m !== s.meter) useGolf.setState({ meter: m });
  return m !== s.meter;
}

/** The playback reached the end of the path. */
export function settled() {
  const s = useGolf.getState();
  const r = s.round;
  if (!r || r.phase !== "flight") return;
  const nr = reduce(r, { type: "settled" });
  const rec = r.last!.record;
  useGolf.setState({ round: nr, since: now(), label: rec.label, announce: `${rec.label}. Lying ${nr.players[rec.player].strokes}.` });
}

export function next() {
  const s = useGolf.getState();
  const r = s.round;
  if (!r) return;
  if (r.phase === "rest") toAddress(reduce(r, { type: "next" }));
  else if (r.phase === "holed") useGolf.setState({ round: reduce(r, { type: "next" }), since: now() });
  else if (r.phase === "card") {
    const nr = reduce(r, { type: "next" });
    const hole = holeOf(nr);
    useGolf.setState({
      round: nr,
      since: now(),
      label: "",
      tut: 0,
      announce: nr.phase === "done" ? "Round complete." : `Hole ${nr.holes[nr.hole] + 1}, ${hole.name}, par ${hole.par}.`,
    });
  }
}

export function relief() {
  const s = useGolf.getState();
  const r = s.round;
  if (!r || r.phase !== "address" || s.meter.phase === "down") return;
  const nr = reduce(r, { type: "relief" });
  useGolf.setState({ paused: false, label: "Relief taken, +1", since: now() });
  if (nr.phase === "address") toAddress(nr);
  else useGolf.setState({ round: nr, since: now(), label: "Picked up at the maximum score" });
}

/* ------------------------------------------------------- address edits */
const live = () => {
  const s = useGolf.getState();
  return s.round?.phase === "address" && s.meter.phase === "idle" && !s.paused ? s : null;
};
export function aimBy(rad: number) {
  const s = live();
  if (!s) return;
  useGolf.setState({ aim: s.aim + rad, tut: s.tut === 1 ? 2 : s.tut });
}
export function setAim(rad: number) {
  const s = live();
  if (s) useGolf.setState({ aim: rad, tut: s.tut === 1 ? 2 : s.tut });
}
/** Aim at a point (map click): turns there and suggests the club. */
export function aimAt(x: number, z: number) {
  const s = live();
  if (!s || !s.round) return;
  const r = s.round;
  const p = r.players[r.turn];
  const ctx = strokeContext(r, { aim: 0 });
  const pick = suggestClub(ctx.course.tuning, holeOf(r), p.ball, [x, z], ctx.launch.lie, ctx.launch.greenside);
  useGolf.setState({ aim: aimTo(p.ball, [x, z]), club: pick.club, type: pick.type, meter: meterFor(r, pick.club, s.speed, s.tut) });
}
export function clubBy(dir: number) {
  const s = live();
  if (!s || !s.round) return;
  const lie = strokeContext(s.round, { aim: s.aim }).launch.lie;
  let i = clubIndex(s.club);
  for (let k = 0; k < CLUBS.length; k++) {
    i += dir;
    if (i < 0 || i >= CLUBS.length) return;
    const c = CLUBS[i];
    if (c.id === "D" && lie.surface !== "tee" && lie.surface !== "fairway") continue;
    if (clubAllowed(c.id, lie)) {
      const type = c.types.includes(s.type) ? s.type : c.types[0];
      useGolf.setState({ club: c.id, type, meter: meterFor(s.round, c.id, s.speed, s.tut), tut: s.tut === 2 ? 3 : s.tut });
      return;
    }
  }
}
export function cycleType() {
  const s = live();
  if (!s) return;
  const types = CLUB[s.club].types;
  if (types.length < 2) return;
  const type = types[(types.indexOf(s.type) + 1) % types.length];
  useGolf.setState({ type });
}
export function shapeBy(d: number) {
  const s = live();
  if (!s || s.club === "P") return;
  useGolf.setState({ shape: Math.max(-2, Math.min(2, s.shape + d)) });
}
export function toggleMap(open?: boolean) {
  const s = useGolf.getState();
  if (!s.round || (s.round.phase !== "address" && !s.overview)) return;
  useGolf.setState({ overview: open ?? !s.overview });
}
export function setSpeed(speed: MeterSpeed) {
  useGolf.setState({ speed });
}
export function setPaused(paused: boolean) {
  if (paused) cancelSwing();
  useGolf.setState({ paused, rules: false });
}
export function backToSheet() {
  useGolf.setState({ view: "sheet", round: null, paused: false, rules: false, overview: false, label: "" });
}
