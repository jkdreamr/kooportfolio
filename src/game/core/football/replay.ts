/**
 * Replays: seed + rival + mode + per-tick inputs (run-length encoded) and
 * the kicks as (powerT, aimT). `runReplay` feeds them back through `step`.
 */
import { applyKick } from "./drive";
import { createGame, type GameOptions } from "./state";
import { step } from "./step";
import { newInput, type GameState, type KickResult, type TickInput } from "./types";

/** Quantises an input to 1/100 yd so recorded replays are exact. */
const q = (v: number) => Math.round(v * 100) / 100;
function encode(i: TickInput): string {
  return [q(i.moveX), q(i.moveY), i.sprint ? 1 : 0, i.snap ? 1 : 0, i.pick, i.throwTarget, q(i.throwX), q(i.throwY), q(i.throwPower), i.action, i.select].join(",");
}
function decode(text: string, out: TickInput): TickInput {
  const v = text.split(",").map(Number);
  out.moveX = v[0];
  out.moveY = v[1];
  out.sprint = v[2] === 1;
  out.snap = v[3] === 1;
  out.pick = v[4];
  out.throwTarget = v[5];
  out.throwX = v[6];
  out.throwY = v[7];
  out.throwPower = v[8];
  out.action = v[9];
  out.select = v[10];
  return out;
}
/** Quantises an input in place (call before stepping a recorded input). */
export function quantise(i: TickInput): TickInput {
  return decode(encode(i), i);
}

export type Replay = { options: GameOptions; ticks: [string, number][]; kicks: [number, KickResult][] };

export class Recorder {
  readonly replay: Replay;
  private tick = 0;
  constructor(options: GameOptions) {
    this.replay = { options, ticks: [], kicks: [] };
  }
  /** Records one tick's input (after quantise). */
  input(i: TickInput) {
    const e = encode(i);
    const last = this.replay.ticks[this.replay.ticks.length - 1];
    if (last && last[0] === e) last[1]++;
    else this.replay.ticks.push([e, 1]);
    this.tick++;
  }
  /** Records a kick's result, applied before tick `this.tick`. */
  kick(result: KickResult) {
    this.replay.kicks.push([this.tick, result]);
  }
}

export function runReplay(r: Replay): GameState {
  const s = createGame(r.options);
  const input = newInput();
  let tick = 0,
    k = 0;
  for (const [e, n] of r.ticks) {
    decode(e, input);
    for (let j = 0; j < n; j++) {
      while (k < r.kicks.length && r.kicks[k][0] === tick) applyKick(s, r.kicks[k++][1]);
      step(s, input);
      tick++;
    }
  }
  while (k < r.kicks.length) applyKick(s, r.kicks[k++][1]);
  return s;
}
