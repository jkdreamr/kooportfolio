/**
 * The in-frame kick screen (PAT, field goal, kick to win): behind the kicker,
 * a vertical power bar, a horizontal aim needle and the ball flown along the
 * real flight. Timing and result are the shared `core/stadiumChallenge.ts`
 * model untouched (`powerAt`, `aimAt`, the two clocks, `resolveAttempt`):
 * this file adds no rule. `runKick` takes an injected press reader (tests,
 * bots, versus).
 */
import { AIM_LIMIT, aimAt, aimForAngle, attemptFor, idealAngle, neededPower, powerAt, powerZone, resolveAttempt, snapClock, swingWindow, windMph, type Attempt } from "../../core/stadiumChallenge";
import { FIELD_GOAL, FLIGHT_STEP, YARD_M } from "../../core/fieldGoal";
import type { KickKind, KickResult } from "../../core/football";
import { C } from "./atlas";
import { BOARD_H, LH, LW } from "./camera";
import { drawBig, bigWidth } from "./font";
import type { ViewState } from "./view";

export type KickStage = "power" | "aim" | "flight" | "done";
export type KickSpec = { kind: KickKind; yards: number; rung: number; kickNo: number; seed: number };
export type KickRun = {
  kind: KickKind;
  attempt: Attempt;
  stage: KickStage;
  /** Seconds into the current stage. */
  t: number;
  powerT: number | null;
  aimT: number | null;
  power: number;
  aim: number;
  result: KickResult | null;
  flight: ReturnType<typeof resolveAttempt>["flight"];
  /** The green power zone and the aim that splits the posts at the locked (or ideal) power. */
  pStar: number;
  zone: number;
  aimIdeal: number;
  aimTol: number;
};

/**
 * Football's bars run at their own speed (the Field Goals game keeps 1):
 * the PAT bar sweeps slowly so a decent press is nearly always good (≈96%
 * with 60 ms of timing noise); field goals run a touch faster (45 yd ≈ 67%).
 * The model only ever sees bar time, so no rule changes.
 */
export const BAR_SPEED: Readonly<Record<KickKind, number>> = { pat: 0.55, fg: 1.15, tie: 1.15 };

/** Flight playback: the ball reaches the posts in about this long, then the result holds. */
export const FLIGHT_S = 0.9;
export const HOLD_S = 0.8;

const tolFor = (a: Attempt) => (FIELD_GOAL.halfWidth - FIELD_GOAL.ballRadius - FIELD_GOAL.postRadius) / Math.max(5, a.spot.d) / (2 * AIM_LIMIT);

export function newKick(spec: KickSpec): KickRun {
  const attempt = attemptFor(spec.seed, spec.rung, spec.kickNo, spec.yards);
  const pStar = neededPower(attempt.spot),
    zone = powerZone(attempt.yards);
  const p = Math.min(1, pStar + zone / 2);
  return { kind: spec.kind, attempt, stage: "power", t: 0, powerT: null, aimT: null, power: 0, aim: attempt.aimStart, result: null, flight: null, pStar, zone, aimIdeal: aimForAngle(idealAngle(attempt.spot, p)), aimTol: tolFor(attempt) };
}

function resolve(k: KickRun) {
  const r = resolveAttempt(k.attempt, k.powerT, k.aimT);
  k.result = r.result as KickResult;
  k.flight = r.flight;
  k.stage = "flight";
  k.t = 0;
}

/** One press: locks the bar of the current stage at its current time. */
export function pressKick(k: KickRun) {
  if (k.stage === "power") {
    k.powerT = k.t;
    k.power = powerAt(k.t);
    k.aimIdeal = aimForAngle(idealAngle(k.attempt.spot, Math.max(0.05, k.power)));
    k.stage = "aim";
    k.t = 0;
  } else if (k.stage === "aim") {
    k.aimT = k.t;
    k.aim = aimAt(k.t, k.attempt.rung, k.attempt.aimStart);
    resolve(k);
  }
}

/** Seconds the flight plays for (the real flight, sped up to reach the posts in FLIGHT_S). */
export const flightSpeed = (k: KickRun) => (k.flight ? Math.max(1, k.flight.crossT / FLIGHT_S) : 1);

/** Advances the kick by dt; a press this tick locks the current bar first. Returns true when done. */
export function tickKick(k: KickRun, dt: number, press = false): boolean {
  if (press) pressKick(k);
  if (k.stage === "done") return true;
  k.t += k.stage === "flight" ? dt : dt * BAR_SPEED[k.kind];
  if (k.stage === "power") {
    k.power = powerAt(k.t);
    if (k.t > snapClock(k.attempt.rung)) resolve(k);
  } else if (k.stage === "aim") {
    k.aim = aimAt(k.t, k.attempt.rung, k.attempt.aimStart);
    if (k.t > swingWindow(k.attempt.rung)) resolve(k);
  } else if (k.stage === "flight") {
    const len = k.flight ? (k.flight.path.length / 3) * FLIGHT_STEP : 0.6;
    if (k.t * flightSpeed(k) >= Math.min(len, k.flight ? k.flight.crossT + 0.4 : 0.6) && k.t >= FLIGHT_S + HOLD_S) k.stage = "done";
  }
  return k.stage === "done";
}

/** Runs a whole kick with an injected press reader (called once per tick with the stage and its time). */
export function runKick(spec: KickSpec, readPress: (stage: KickStage, t: number) => boolean, dt = 1 / 60): KickRun {
  const k = newKick(spec);
  for (let n = 0; n < 60 * 30 && !tickKick(k, dt, k.stage !== "flight" && readPress(k.stage, k.t)); n++);
  return k;
}

/* ------------------------------------------------------------- drawing */
const F = 250;
const HORIZON = 70;
const CX = LW / 2;
type Proj = { camX: number; camD: number; camH: number };
const proj = { camX: 0, camD: 0, camH: 1.8 } as Proj;
const px = (x: number, d: number) => Math.round(CX + (F * (x - proj.camX)) / Math.max(0.5, proj.camD - d));
const py = (y: number, d: number) => Math.round(HORIZON + (F * (proj.camH - y)) / Math.max(0.5, proj.camD - d));

/** Back-view kicker and kneeling holder, painted once per kit. */
const KICKER = [
  ".....KKKKK......",
  "....KHHTHHK.....",
  "...KHHHTHHHK....",
  "...KHHHTHHHK....",
  "...KhHHTHHhK....",
  "....KhhThhK.....",
  "..KKJJJJJJJKK...",
  ".KJJJJJJJJJJJK..",
  ".KJJJWJWJJJJJK..",
  ".KSJJWWWJJJJSK..",
  ".KSJJJJWJJJJSK..",
  "..KKjjjjjjjKK...",
  "...KPPPPPPPK....",
  "...KPPPpPPPK....",
  "...KPPK.KPPK....",
  "...KJJK.KJJK....",
  "...KJJK.KJJK....",
  "...KBBK.KBBK....",
  "...KKKK.KKKK....",
];
const KICK_LEG = [
  "...KPPPPPPPK....",
  "...KPPPpPPPK....",
  "...KPPK.KPPPK...",
  "...KJJK..KPPK...",
  "...KJJK...KJK...",
  "...KBBK...KBK...",
  "...KKKK...KK....",
];
const HOLDER = [
  "....KKKKK.......",
  "...KHHTHHK......",
  "..KHHHTHHHK.....",
  "..KhHHTHHhK.....",
  "..KKKJJJKKK.....",
  ".KJJJWWJJJJK....",
  "KSJJJWWJJJJSK...",
  "KSKjjjjjjjKSK...",
  ".KKPPPPPPPKKK...",
  "KBBPPPPPPPBBK...",
  "KKKKKKKKKKKKK...",
];
let sprites: { key: string; canvas: HTMLCanvasElement } | null = null;
function kickSprites(v: ViewState) {
  const kit = v.atlas.kits[v.poss];
  const key = kit.jersey + kit.helmet;
  if (sprites?.key === key) return sprites.canvas;
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 20;
  const g = c.getContext("2d")!;
  const col: Record<string, string> = { K: C.ink, H: kit.helmet, h: kit.helmetShade, T: kit.stripe, J: kit.jersey, j: kit.jerseyShade, W: kit.number, P: kit.pants, p: kit.pantsShade, B: C.shoe, S: "#c08a5e" };
  const paint = (rows: readonly string[], x: number, y: number) => rows.forEach((r, ry) => [...r].forEach((ch, rx) => ch !== "." && ((g.fillStyle = col[ch] ?? C.ink), g.fillRect(x + rx, y + ry, 1, 1))));
  paint(KICKER, 0, 0);
  paint([...KICKER.slice(0, 12), ...KICK_LEG], 16, 0);
  paint(HOLDER, 32, 9);
  sprites = { key, canvas: c };
  return c;
}

const RESULT_TEXT: Record<KickResult, string> = { Good: "GOOD!", "Wide left": "WIDE LEFT", "Wide right": "WIDE RIGHT", Short: "SHORT", Doink: "DOINK!", Blocked: "BLOCKED" };

export function drawKick(g: CanvasRenderingContext2D, k: KickRun, v: ViewState) {
  const a = k.attempt,
    spot = a.spot;
  proj.camX = spot.x * 0.6;
  proj.camD = spot.d + 10;
  const opp = v.teams[1 - v.poss];
  const home = v.teams[v.poss];
  // Stands: dark tiers with a crowd in the home colours, a lit rim.
  g.fillStyle = C.night;
  g.fillRect(0, BOARD_H, LW, HORIZON - BOARD_H);
  const tones = [home.primary, C.gold, C.chalk, "#3a4a5e", "#c47a5a"];
  const wave = Math.floor(v.time * 6) & 1;
  for (let y = BOARD_H + 3; y < HORIZON - 6; y += 3)
    for (let x = (y >> 1) & 1; x < LW; x += 2) {
      const n = (x * 31 + y * 17) % 23;
      g.fillStyle = tones[n % tones.length];
      g.fillRect(x, y - (k.stage === "flight" && k.result === "Good" && (n + wave) & 1 ? 1 : 0), 1, 2);
    }
  g.fillStyle = "#0b1622";
  g.globalAlpha = 0.45;
  g.fillRect(0, BOARD_H, LW, HORIZON - BOARD_H);
  g.globalAlpha = 1;
  g.fillStyle = C.navy;
  g.fillRect(0, HORIZON - 6, LW, 6);
  g.fillStyle = C.amber;
  g.fillRect(0, HORIZON - 6, LW, 1);
  // Turf: 5-yard bands toward the camera, the end zone in the opponent's colour.
  g.fillStyle = C.sideline;
  g.fillRect(0, HORIZON, LW, LH - HORIZON);
  const goal = 10 * YARD_M;
  for (let n = 0; n < 24; n++) {
    const d0 = n === 0 ? 0 : goal + (n - 1) * 5 * YARD_M,
      d1 = n === 0 ? goal : goal + n * 5 * YARD_M;
    if (d0 > proj.camD - 1) break;
    const y0 = py(0, d0),
      y1 = Math.min(LH, py(0, Math.min(d1, proj.camD - 1)));
    for (let y = y0; y < y1; y++) {
      const d = proj.camD - (F * proj.camH) / Math.max(0.5, y - HORIZON + 0.5);
      const l = px(-24.4, d),
        r = px(24.4, d);
      g.fillStyle = n === 0 ? opp.primary : n & 1 ? C.turfA : C.turfB;
      g.fillRect(Math.max(0, l), y, Math.min(LW, r) - Math.max(0, l), 1);
    }
    g.fillStyle = C.chalk;
    const yl = py(0, d1);
    if (yl < LH) g.fillRect(Math.max(0, px(-24.4, d1)), yl, Math.min(LW, px(24.4, d1)) - Math.max(0, px(-24.4, d1)), 1);
  }
  // End zone word, flat on the grass.
  if (py(0, 0) - py(0, goal) >= 9) {
    const word = opp.name.toUpperCase();
    drawBig(g, word, CX - (bigWidth(word) >> 1), py(0, goal * 0.5) - 3, opp.id === "sf" ? C.gold : "#f3ead2");
  }
  // Hash ticks and the line of scrimmage spot.
  g.fillStyle = "#cfd8b988";
  for (let n = 1; n < 60; n++) {
    const d = goal + n * YARD_M;
    if (d > proj.camD - 2) break;
    const y = py(0, d);
    const w = Math.max(1, Math.round(F / (proj.camD - d) / 2));
    g.fillRect(px(-2.82, d) - (w >> 1), y, w, 1);
    g.fillRect(px(2.82, d) - (w >> 1), y, w, 1);
  }
  // The posts.
  const base = py(0, 0),
    bar = py(FIELD_GOAL.crossbar, 0),
    top = Math.max(BOARD_H + 1, py(FIELD_GOAL.crossbar + FIELD_GOAL.uprightHeight, 0));
  const pl = px(-FIELD_GOAL.halfWidth, 0),
    pr = px(FIELD_GOAL.halfWidth, 0),
    pc = px(0, 0);
  g.fillStyle = C.ink;
  g.fillRect(pc - 1, bar, 3, base - bar + 1);
  g.fillRect(pl - 1, bar - 1, pr - pl + 3, 3);
  g.fillRect(pl - 1, top, 3, bar - top);
  g.fillRect(pr - 1, top, 3, bar - top);
  g.fillStyle = C.post;
  g.fillRect(pc, bar, 1, base - bar);
  g.fillRect(pl, bar, pr - pl + 1, 1);
  g.fillRect(pl, top, 1, bar - top);
  g.fillRect(pr, top, 1, bar - top);
  // A wind sock on a pole beside the posts.
  if (spot.wind) {
    const sx = pr + 18,
      sy = bar - 6;
    g.fillStyle = C.chalkDim;
    g.fillRect(sx, sy, 1, base - sy);
    g.fillStyle = "#ff7a2f";
    const dir = spot.wind > 0 ? 1 : -1;
    const len = 3 + Math.round(Math.min(1, Math.abs(spot.wind) / 1.6) * 6);
    for (let i = 0; i < len; i++) g.fillRect(sx + dir * (i + 1), sy + (i > len / 2 ? 1 : 0), 1, 2 - (i & 1 ? 0 : 0));
  }
  // The aim arrow on the turf, from the spot toward where the needle points.
  const ang = (2 * k.aim - 1) * AIM_LIMIT;
  if (k.stage === "aim" || k.stage === "power") {
    g.fillStyle = k.stage === "aim" ? C.amber : "#f3ead266";
    for (let i = 1; i < 14; i++) {
      const dd = spot.d - (i / 14) * spot.d * 0.85;
      const xx = spot.x + Math.tan(ang) * (spot.d - dd);
      g.fillRect(px(xx, dd), py(0, dd), 2, 1);
    }
  }
  // Holder and kicker.
  const sp = kickSprites(v);
  const bx = px(spot.x, spot.d),
    by = py(0, spot.d);
  g.drawImage(sp, 32, 9, 13, 11, bx + 3, by - 20, 26, 22);
  const kicked = k.stage === "flight" || k.stage === "done";
  const run = k.stage === "aim" ? Math.min(1, k.t / 0.6) : kicked ? 1 : 0;
  g.drawImage(sp, kicked ? 16 : 0, 0, 16, 20, bx - 58 + Math.round(run * 30), by - 42 + Math.round(run * 6), 32, 40);
  // The ball: on the tee, then along the real flight (projected), shrinking with distance.
  let ballX = spot.x,
    ballY: number = FIELD_GOAL.tee,
    ballD = spot.d;
  if (kicked && k.flight) {
    const path = k.flight.path;
    const i = Math.min(path.length / 3 - 1, Math.floor((k.t * flightSpeed(k)) / FLIGHT_STEP));
    ballX = path[i * 3];
    ballY = path[i * 3 + 1];
    ballD = path[i * 3 + 2];
  } else if (kicked) {
    // Blocked: the ball pops up and back off the line.
    const t = Math.min(1, k.t / 0.6);
    ballD = spot.d - 1.5 * t + 3 * t * t;
    ballY = FIELD_GOAL.tee + 2.4 * t * (1 - t) * 2;
  }
  const depth = Math.max(0.5, proj.camD - ballD);
  const r = Math.max(1, Math.round((F * 0.14) / depth));
  // A short trail behind the ball in flight so a far ball still reads.
  if (kicked && k.flight) {
    const path = k.flight.path;
    const i0 = Math.min(path.length / 3 - 1, Math.floor((k.t * flightSpeed(k)) / FLIGHT_STEP));
    g.fillStyle = "#f3ead288";
    for (let j = 1; j <= 5; j++) {
      const i = Math.max(0, i0 - j * 3);
      g.fillRect(px(path[i * 3], path[i * 3 + 2]), py(path[i * 3 + 1], path[i * 3 + 2]), 1, 1);
    }
  }
  g.fillStyle = C.shadow;
  g.fillRect(px(ballX, ballD) - r, py(0, ballD), 2 * r, 1);
  if (r <= 1) {
    g.fillStyle = C.ink;
    g.fillRect(px(ballX, ballD) - 1, py(ballY, ballD) - 1, 3, 3);
  }
  g.fillStyle = C.ball;
  g.fillRect(px(ballX, ballD) - r, py(ballY, ballD) - r, 2 * r, Math.max(2, Math.round(r * 1.3)));
  if (r > 1) {
    g.fillStyle = C.lace;
    g.fillRect(px(ballX, ballD) - 1, py(ballY, ballD) - r + 1, 2, 1);
  }
  // Power bar (left), aim bar (top), their clocks.
  drawBars(g, k);
  // Wind as text.
  if (spot.wind) {
    const txt = `WIND ${windMph(spot.wind)} ${spot.wind > 0 ? ">" : "<"}`;
    g.fillStyle = C.night;
    g.fillRect(LW - 10 - bigWidth(txt), BOARD_H + 3, bigWidth(txt) + 8, 11);
    drawBig(g, txt, LW - 6 - bigWidth(txt), BOARD_H + 5, C.chalk);
  }
  if ((k.stage === "flight" && k.t >= FLIGHT_S) || k.stage === "done") {
    const text = RESULT_TEXT[k.result ?? "Blocked"];
    const w = bigWidth(text, 2);
    const x = (LW - w) >> 1,
      y = BOARD_H + 18;
    g.fillStyle = C.night;
    g.fillRect(x - 6, y - 4, w + 12, 22);
    drawBig(g, text, x, y, k.result === "Good" ? C.amber : C.chalk, 2);
  }
}

function drawBars(g: CanvasRenderingContext2D, k: KickRun) {
  // Power: vertical, 8 × 110 at the left.
  const x = 10,
    y0 = 40,
    h = 110;
  g.fillStyle = C.ink;
  g.fillRect(x - 2, y0 - 2, 12, h + 4);
  g.fillStyle = "#2a3a4c";
  g.fillRect(x, y0, 8, h);
  const zy0 = y0 + h - Math.round(Math.min(1, k.pStar + k.zone) * h),
    zy1 = y0 + h - Math.round(Math.min(1, k.pStar) * h);
  g.fillStyle = "#7a2230";
  g.fillRect(x, y0, 8, Math.max(0, zy0 - y0));
  g.fillStyle = "#58a83c";
  g.fillRect(x, zy0, 8, Math.max(1, zy1 - zy0));
  const p = k.stage === "power" ? k.power : powerAt(k.powerT ?? 0);
  const fill = Math.round(Math.min(1, p) * h);
  g.fillStyle = k.stage === "power" ? C.amber : "#f8d45caa";
  g.fillRect(x + 2, y0 + h - fill, 4, fill);
  g.fillStyle = C.chalk;
  g.fillRect(x - 2, y0 + h - fill, 12, 1);
  // Snap clock as a shrinking tick under the bar.
  const clock = snapClock(k.attempt.rung);
  if (Number.isFinite(clock) && k.stage === "power") {
    g.fillStyle = C.amber;
    g.fillRect(x - 2, y0 - 6, Math.round(12 * Math.max(0, 1 - k.t / clock)), 2);
  }
  // Aim: horizontal under the board, the green slot where the posts are.
  const ax = 96,
    aw = 128,
    ay = LH - 12;
  g.fillStyle = C.ink;
  g.fillRect(ax - 2, ay - 2, aw + 4, 9);
  g.fillStyle = "#2a3a4c";
  g.fillRect(ax, ay, aw, 5);
  const gx = ax + Math.round(Math.max(0, k.aimIdeal - k.aimTol) * aw),
    gw = Math.max(2, Math.round(2 * k.aimTol * aw));
  g.fillStyle = "#58a83c";
  g.fillRect(gx, ay, Math.min(gw, ax + aw - gx), 5);
  if (k.stage !== "power") {
    const nx = ax + Math.round(k.aim * (aw - 1));
    g.fillStyle = C.chalk;
    g.fillRect(nx - 1, ay - 3, 3, 11);
    g.fillStyle = C.ink;
    g.fillRect(nx, ay - 2, 1, 9);
    const win = swingWindow(k.attempt.rung);
    if (Number.isFinite(win) && k.stage === "aim") {
      g.fillStyle = C.amber;
      g.fillRect(ax, ay + 7, Math.round(aw * Math.max(0, 1 - k.t / win)), 1);
    }
  }
  if (k.stage === "power" || k.stage === "aim") drawBig(g, k.stage === "power" ? "POWER" : "AIM", k.stage === "power" ? 4 : ax - 24, k.stage === "power" ? y0 + h + 5 : ay - 1, C.amber);
}
