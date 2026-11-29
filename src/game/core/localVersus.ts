/**
 * Local versus (two players, one keyboard): the engine-side stub. Everything
 * else (key capture, setup card, legends, result) is the lazy `game/versus`
 * chunk, loaded only when someone picks "2 players · same keyboard".
 */
import type { VersusApi } from "../versus";

/** One player's controls for one read (screen axes: x right, y down). */
export type Pad = {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
  /** Edges since the last read (each fires once). */
  aDown: boolean;
  aUp: boolean;
  bDown: boolean;
  prev: boolean;
  next: boolean;
  /** 0-3 pressed since the last read, else -1. */
  pick: number;
};
export const freshPad = (): Pad => ({ x: 0, y: 0, a: false, b: false, aDown: false, aUp: false, bDown: false, prev: false, next: false, pick: -1 });

export const LOCAL_LABEL = "2 players · same keyboard";

/**
 * `on` from the setup card until the players leave; `live` only while the
 * ball is in play (not on the card, paused or in the resume "Ready" hold).
 * `api` is the loaded chunk.
 */
export const versus = { on: false, live: false, game: "", api: null as VersusApi | null };

let chunk: Promise<VersusApi> | null = null;
export const loadVersus = () =>
  (chunk ??= import("../versus").then((m) => (versus.api = m.api)));

/** A keyboard is plausible and the screen is big enough for two trays. */
export const keyboardPlausible = () =>
  typeof matchMedia === "function" &&
  matchMedia("(any-pointer: fine)").matches &&
  innerWidth >= 900 &&
  innerHeight >= 540;
