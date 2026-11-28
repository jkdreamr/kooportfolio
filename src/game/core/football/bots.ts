/**
 * Tuning bots: pure functions of the state and their own memory that act
 * through the same tick input a person does. `act` drives the QA hook too.
 */
import { FIELD_W, MAN0, MAX_RANGE, MID_X, QB, RUSH0, SLOTS, T1, TARGETS } from "./constants";
import { fourthDownOptions } from "./drive";
import { draw, deriveSeed } from "./rng";
import { leadPoint, nearest, nearOut, throwOpenness } from "./throw";
import { clearInput, type GameState, type TickInput } from "./types";

export type BotName = "idle" | "firstRead" | "openMan" | "scrambler" | "deepOnly" | "oracle";
export const BOT_NAMES: readonly BotName[] = ["idle", "firstRead", "openMan", "scrambler", "deepOnly", "oracle"];
export type BotMemory = { rng: Int32Array; openFor: Float64Array; kickNoiseMs: number };
export const botMemory = (seed: number): BotMemory => ({ rng: new Int32Array([deriveSeed(seed, 0xb07)]), openFor: new Float64Array(TARGETS + 1), kickNoiseMs: 60 });

const gauss = (m: BotMemory) => Math.sqrt(-2 * Math.log(1 - draw(m.rng, 0) * 0.999999)) * Math.cos(2 * Math.PI * draw(m.rng, 0));

/** Separation of target i now: nearest defender distance (0 while behind the line). */
export const separation = (s: GameState, i: number) => (s.y[i] >= s.los + 1 ? nearest(s, s.x[i], s.y[i], MAN0, SLOTS) : 0);
const openness = throwOpenness;
const OPEN_READ = 0.6;

/** Runner: away from the nearest defender, up-field, sprinting; juke when close. */
function runner(s: GameState, out: TickInput) {
  const c = s.carrier;
  const d = nearest(s, s.x[c], s.y[c], MAN0, SLOTS);
  const k = nearOut;
  out.sprint = true;
  if (k >= 0 && d < 6) {
    out.moveX = s.x[k] > s.x[c] ? -1 : 1;
    if (s.x[c] < 3) out.moveX = 1;
    if (s.x[c] > 25) out.moveX = -1;
    if (d < 1.6) out.action = 1;
  } else out.moveX = (14 - s.x[c]) / 14;
}

function fourth(s: GameState, out: TickInput) {
  const fg = fourthDownOptions(s).fieldGoal;
  if (s.toGo <= 2 && s.los > 40) out.pick = 1;
  else if (fg !== null && fg <= 50) out.pick = 2;
  else if (s.los > 55 && s.toGo <= 5) out.pick = 1;
  else out.pick = 3;
}

function scramble(s: GameState, out: TickInput) {
  // Escape the pocket sideways, away from the rushers, then turn up-field.
  let lx = 0;
  for (let r = RUSH0; r < SLOTS; r++) lx += s.x[r];
  lx /= 2;
  const off = s.x[QB] - MID_X;
  const dir = Math.abs(off) > 1 ? Math.sign(off) : s.x[QB] < lx ? -1 : 1;
  const wide = Math.abs(off) > 5.5;
  out.moveX = wide ? dir * 0.15 : dir;
  out.moveY = wide ? 1 : 0.2;
  out.sprint = true;
}

/** Pressure: throw to the best read if there is one (a check-down will do), else throw it away. */
function pressureThrow(s: GameState, out: TickInput) {
  let b = 0,
    bo = 0.2;
  for (let i = T1; i < T1 + TARGETS; i++) {
    const o = throwOpenness(s, i);
    if (o > bo && leadPoint(s, i)[1] >= s.los - 3) {
      bo = o;
      b = i;
    }
  }
  if (b) {
    out.throwTarget = b;
    return;
  }
  out.throwTarget = -1;
  out.throwX = s.x[QB] < MID_X ? -6 : FIELD_W + 6;
  out.throwY = s.los + 6;
  out.throwPower = -1;
}

/** Fills `out` for this tick. */
export function botInput(name: BotName, s: GameState, m: BotMemory, out: TickInput): TickInput {
  clearInput(out);
  if (s.phase === "presnap") {
    out.snap = true;
    return out;
  }
  if (s.phase === "fourth") {
    if (name === "idle") out.pick = 1;
    else fourth(s, out);
    return out;
  }
  if (s.phase === "rival") {
    out.snap = true;
    return out;
  }
  if (s.phase === "run") {
    if (name !== "idle") runner(s, out);
    return out;
  }
  if (s.phase !== "live") return out;
  switch (name) {
    case "idle":
      return out;
    case "firstRead":
      if (s.t >= 1.2) out.throwTarget = T1;
      return out;
    case "scrambler":
      scramble(s, out);
      return out;
    case "deepOnly":
      if (s.t >= 2.4) {
        let deep = T1;
        for (let i = T1; i < T1 + TARGETS; i++) if (s.y[i] > s.y[deep]) deep = i;
        out.throwTarget = deep;
      }
      return out;
    case "openMan":
    case "oracle": {
      // openMan: 250 ms reaction (a target must have been open that long)
      // and some power noise. The oracle: a faster read (150 ms), perfect power.
      const oracle = name === "oracle";
      let best = 0,
        bestO = 0;
      for (let i = T1; i < T1 + TARGETS; i++) {
        const o = openness(s, i);
        m.openFor[i] = o >= OPEN_READ && leadPoint(s, i)[1] >= s.los + 1 ? m.openFor[i] + 1 / 60 : 0;
        if (m.openFor[i] >= (oracle ? 0.15 : 0.25) && o > bestO && leadPoint(s, i)[3] < MAX_RANGE) {
          best = i;
          bestO = o;
        }
      }
      if (best) {
        out.throwTarget = best;
        const pStar = Math.min(1, leadPoint(s, best)[3] / MAX_RANGE);
        out.throwPower = oracle ? pStar : Math.max(0, Math.min(1, pStar + gauss(m) * 0.05));
        m.openFor.fill(0);
      } else {
        let rusher = 99;
        for (let r = RUSH0; r < SLOTS; r++) rusher = Math.min(rusher, Math.hypot(s.x[r] - s.x[QB], s.y[r] - s.y[QB]));
        if (rusher < 3 || s.t >= 3.2) pressureThrow(s, out);
      }
      return out;
    }
  }
  return out;
}

/** Kick lock noise (ms) by bot. */
export const KICK_NOISE: Readonly<Record<BotName, number>> = { idle: 140, firstRead: 90, openMan: 60, scrambler: 90, deepOnly: 90, oracle: 0 };
export { gauss };
