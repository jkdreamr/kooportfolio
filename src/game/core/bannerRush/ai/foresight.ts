/**
 * Foresight (Maxed and Legend): before committing to a defence, the AI plays
 * each candidate forward a few seconds on a scratch copy of the board, with
 * every side passive, and keeps the one that leaves it best off, or none if
 * waiting is as good. It sees only what is public plus its own hand, like a
 * player picturing the next few seconds; it never reads the opponent's hand.
 * The scratch state is allocated once per process and reused.
 */
import { MAX_ENTS } from "../constants";
import { STARTER_DECKS, UNIT_SPECS } from "../cards";
import { createMatch, mirX, mirY } from "../state";
import { step } from "../step";
import type { AiMemory, DeployInput, MatchState, Side } from "../types";
import { UNIT_VALUE } from "./observe";

let scratch: MatchState | null = null;
let keys: string[] = [];
let memKeys: string[] = [];
const input: DeployInput = { side: 0, slot: 0, x: 0, y: 0 };
const inputs: DeployInput[] = [input];
const none: DeployInput[] = [];

type Bag = Record<string, unknown>;
function copyInto(dst: Bag, src: Bag, ks: string[]) {
  for (let k = 0; k < ks.length; k++) {
    const key = ks[k];
    const v = src[key];
    if (typeof v === "number") dst[key] = v;
    else if (ArrayBuffer.isView(v)) (dst[key] as Int32Array).set(v as Int32Array);
  }
}

/** Copies `s` into the scratch state with both AIs switched off. */
function load(s: MatchState): MatchState {
  if (!scratch) {
    // Built like a real match so it shares the state's shape (fast property access).
    scratch = createMatch({ seed: 1, decks: [STARTER_DECKS.lawnRush.cards, STARTER_DECKS.lawnRush.cards], ai: [null, null] });
    keys = Object.keys(s).filter((k) => k !== "ai");
    memKeys = Object.keys(s.ai[0]);
  }
  copyInto(scratch as unknown as Bag, s as unknown as Bag, keys);
  for (let side = 0; side < 2; side++) {
    copyInto(scratch.ai[side] as unknown as Bag, s.ai[side] as unknown as Bag, memKeys);
    (scratch.ai[side] as AiMemory).enabled = 0;
  }
  return scratch;
}

/** HP-weighted unit value plus tower HP (1 Glow per 150 HP), from `side`'s point of view. */
function standing(s: MatchState, side: number): number {
  let v = 0;
  for (let i = 0; i < 6; i++) if (s.alive[i]) v += ((s.side[i] === side ? 1 : -1) * s.hp[i]) / 150;
  for (let i = 6; i < MAX_ENTS; i++) {
    if (!s.alive[i]) continue;
    const u = UNIT_SPECS[s.kind[i]];
    if (u.tower) continue;
    v += (s.side[i] === side ? 1 : -1) * UNIT_VALUE[s.kind[i]] * (s.hp[i] / s.maxHp[i]);
  }
  // A unit still near its own Keep is worth less to an attacker than one at the bridge (ignored: short horizon).
  return v + s.glow[side] / 168;
}

/**
 * Score of playing hand slot `slot` at own-frame (ox, oy) now (slot −1: wait),
 * after `ticks` passive ticks. Deterministic: the copy carries the RNG.
 */
export function foresee(s: MatchState, side: number, slot: number, ox: number, oy: number, ticks: number): number {
  const c = load(s);
  let first = slot >= 0;
  input.side = side as Side;
  input.slot = slot;
  input.x = mirX(side, ox);
  input.y = mirY(side, oy);
  for (let k = 0; k < ticks && c.phase !== 4; k++) {
    step(c, first ? inputs : none);
    first = false;
  }
  if (c.phase === 4) return c.winner === side ? 1000 : c.winner < 0 ? 0 : -1000;
  return standing(c, side);
}
