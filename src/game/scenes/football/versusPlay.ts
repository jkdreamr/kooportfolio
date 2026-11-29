/**
 * Football local versus (PLAN_LOCAL_VS §7, landscape): the setup card, the
 * two pads into the offence's TickInput and the defence's safety input, and
 * the legends. Lives in the football chunk; talks to the lazy versus chunk
 * through `versus.api`. Never saves anything.
 *
 * Offence (whoever has the ball): pick 1-2-3 secretly, A snaps, move the QB,
 * B sprints, pick 1-4 throws to that receiver; running: move steers, A
 * jukes, a pick key dives; 4th down: pick 1 go, pick 2 field goal; kicks: A.
 * Defence: moves the free safety, B sprints, A lunges.
 */
import { freshPad, versus } from "../../core/localVersus";
import type { GameState, TickInput } from "../../core/football";
import type { Item, Start } from "../../versus/store";
import { moveFromKeys } from "./camera";

const pads = [freshPad(), freshPad()] as const;
const mv = { moveX: 0, moveY: 0 };

export function card(cb: Pick<Start, "onGo" | "onBack" | "extra">): Start {
  return {
    game: "football",
    title: "Football",
    rules: "Three drives each from your own 25; a touchdown is 7, a field goal 3. With the ball you are the QB; without it you play the free safety. Level after six drives: overtime from the 25 to go.",
    note: "Pick your play secretly: nothing on screen shows which one.",
    rows: [
      { label: "Move (QB or safety)", buttons: ["move"] },
      { label: "Snap · juke · lunge · kick", buttons: ["a"] },
      { label: "Sprint", buttons: ["b"] },
      { label: "Play 1-3 · throw to 1-4", buttons: ["pick"], picks: 4 },
    ],
    mode: "football",
    escape: true,
    corners: ["bl", "br"],
    ownScore: true,
    ...cb,
  };
}

/** This tick's kick press for the in-frame kick: the offence's A. */
export const pressed = { kick: false };

/** Fills the offence `inp` and defence `def` from the two pads for this tick. */
export function fill(s: GameState, inp: TickInput, def: TickInput) {
  const api = versus.api;
  pressed.kick = false;
  if (!api) return;
  const o = s.poss,
    d = (1 - o) as 0 | 1;
  const po = api.read(o, pads[o]),
    pd = api.read(d, pads[d]);
  // Screen axes → field: right is downfield (+y), down is across (+x).
  moveFromKeys(po.y < 0, po.y > 0, po.x < 0, po.x > 0, mv);
  inp.moveX = mv.moveX;
  inp.moveY = mv.moveY;
  inp.sprint = po.b;
  inp.snap = false;
  inp.pick = -1;
  inp.throwTarget = -2;
  inp.throwPower = -1;
  inp.action = 0;
  inp.select = 0;
  if (s.phase === "presnap") {
    if (po.pick >= 0 && po.pick < 3) inp.pick = po.pick;
    inp.snap = po.aDown;
  } else if (s.phase === "fourth") {
    if (po.pick === 0) inp.pick = 1;
    else if (po.pick === 1) inp.pick = 2;
  } else if (s.phase === "live") {
    if (po.pick >= 0) inp.throwTarget = po.pick + 1;
  } else if (s.phase === "run") {
    if (po.aDown) inp.action = 1;
    else if (po.pick >= 0) inp.action = 2;
  } else if (s.phase === "kick") pressed.kick = po.aDown;
  moveFromKeys(pd.y < 0, pd.y > 0, pd.x < 0, pd.x > 0, mv);
  def.moveX = mv.moveX;
  def.moveY = mv.moveY;
  def.sprint = pd.b;
  def.action = pd.aDown ? 1 : 0;
}

let lastHud = "";
/** Score, line and both legends: pushed to the versus HUD only when they change. */
export function hud(s: GameState) {
  const api = versus.api;
  if (!api) return;
  const reg = 6;
  const line = s.drive >= reg ? "Overtime" : `Drive ${Math.min(reg, s.drive + 1)} of ${reg}`;
  const key = `${s.score[0]}|${s.score[1]}|${line}|${s.poss}|${s.phase}`;
  if (key === lastHud) return;
  lastHud = key;
  const k = api.key;
  const picks = (p: 0 | 1, n: number) =>
    Array.from({ length: n }, (_, i) => k(p, "pick", i)).join(" ");
  const legend = (p: 0 | 1): Item[] => {
    if (p !== s.poss) return [[k(p, "move"), "safety"], [k(p, "a"), "lunge"], [k(p, "b"), "sprint"]];
    if (s.phase === "presnap") return [[picks(p, 3), "play (secret)"], [k(p, "a"), "snap"]];
    if (s.phase === "fourth") return [[k(p, "pick", 0), "go for it"], [k(p, "pick", 1), "field goal"]];
    if (s.phase === "kick") return [[k(p, "a"), "power, then aim"]];
    if (s.phase === "run") return [[k(p, "move"), "steer"], [k(p, "a"), "juke"], [picks(p, 1), "dive"], [k(p, "b"), "sprint"]];
    return [[k(p, "move"), "QB"], [picks(p, 4), "throw"], [k(p, "b"), "sprint"]];
  };
  api.hud({ score: [s.score[0], s.score[1]], line, legends: [legend(0), legend(1)] });
}
export const resetHud = () => {
  lastHud = "";
};
