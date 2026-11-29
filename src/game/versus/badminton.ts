/** Badminton versus glue (lazy): the card, the two pads into two inputs, the HUD. */
import type { BadmintonGame, BadmintonInput, BadmintonShot } from "../core/badminton";
import { freshPad } from "../core/localVersus";
import { canReturnBadminton } from "../core/badminton";
import { api, qa } from "./index";
import type { Item, Start } from "./store";

const SHOTS: readonly BadmintonShot[] = ["clear", "drop", "smash"];
const pads = [freshPad(), freshPad()] as const;

export const card = (cb: Pick<Start, "onGo" | "onBack">): Start => ({
  game: "badminton",
  title: "Badminton",
  rules: "Quick singles: first to 7, win by 2. Whoever wins the point serves. Player 1 plays the near side, Player 2 the far side.",
  rows: [
    { label: "Move", buttons: ["move"] },
    { label: "Swing / serve", buttons: ["a"] },
    { label: "Aim left / right", buttons: ["prev", "next"] },
    { label: "Clear · drop · smash", buttons: ["pick"], picks: 3 },
  ],
  mode: "badminton",
  escape: true,
  corners: ["bl", "tr"],
  ...cb,
});

let current: BadmintonGame | null = null;
/** QA: bots per side (chase the landing, swing in reach); an "off" side only serves. */
let auto: readonly [boolean, boolean] | null = null;
function bot(g: BadmintonGame, p: 0 | 1, inp: BadmintonInput, plays: boolean) {
  const me = p ? g.opponent : g.player,
    s = g.shuttle,
    side = p ? "opponent" : "player";
  const tx = s.x + s.vx * 0.35,
    tz = (p ? -1 : 1) * Math.max(1.2, Math.abs(s.z + s.vz * 0.35));
  inp.x = Math.abs(tx - me.x) > 0.15 ? Math.sign(tx - me.x) : 0;
  inp.z = Math.abs(tz - me.z) > 0.15 ? Math.sign(tz - me.z) : 0;
  inp.swing = g.phase === "ready" ? g.server === side : plays && canReturnBadminton(g, side);
  inp.aim = ((g.rally % 3) - 1) as -1 | 0 | 1;
}

/** Both pads into the two inputs. Aim and shot stay where each player left them. */
export function fill(a: BadmintonInput, b: BadmintonInput) {
  const ins = [a, b];
  if (auto && current) {
    bot(current, 0, a, auto[0]);
    bot(current, 1, b, auto[1]);
    return;
  }
  for (const p of [0, 1] as const) {
    const pad = api.read(p, pads[p]),
      inp = ins[p];
    inp.x = pad.x;
    inp.z = pad.y;
    inp.swing = pad.aDown;
    const turn = Number(pad.next) - Number(pad.prev);
    if (turn) inp.aim = Math.max(-1, Math.min(1, inp.aim + turn)) as -1 | 0 | 1;
    if (pad.pick >= 0 && pad.pick < 3) inp.shot = SHOTS[pad.pick];
  }
}

const arrow = (aim: number) => (aim < 0 ? "←" : aim > 0 ? "→" : "↑");
let last = "";
/** Score bar, legends and the result (at the scene's snapshot rate). */
export function sync(g: BadmintonGame, a: BadmintonInput, b: BadmintonInput) {
  if (current !== g) {
    current = g;
    auto = null;
    qa.state = () => ({ p1: [g.player.x, g.player.z], p2: [g.opponent.x, g.opponent.z], score: [...g.score], phase: g.phase, server: g.server, lastHit: g.lastHit, versus: g.versus, aim: [a.aim, b.aim], shot: [a.shot, b.shot] });
    qa.act = (name, v) => {
      if (name === "auto2") auto = Array.isArray(v) ? [!!v[0], !!v[1]] : null;
      else if (name === "score" && Array.isArray(v)) [g.score[0], g.score[1]] = v as [number, number];
    };
  }
  const k = api.key;
  const legend = (p: 0 | 1, inp: BadmintonInput): Item[] => {
    const serving = g.phase === "ready" && g.server === (p ? "opponent" : "player");
    return [
      [k(p, "move"), "move"],
      [k(p, "a"), serving ? "serve" : "swing"],
      [`${k(p, "prev")} ${k(p, "next")}`, `aim ${arrow(inp.aim)}`],
      [`${k(p, "pick", 0)} ${k(p, "pick", 1)} ${k(p, "pick", 2)}`, inp.shot],
    ];
  };
  const line = g.message || (g.rally ? `${g.rally} shot rally` : "");
  const key = `${g.score}|${line}|${g.phase === "ready" && g.server}|${a.aim}${a.shot}${b.aim}${b.shot}`;
  if (key !== last) {
    last = key;
    api.hud({ score: [g.score[0], g.score[1]], line, legends: [legend(0, a), legend(1, b)] });
  }
  if (g.phase === "over" && g.winner)
    api.result({
      winner: g.winner === "player" ? 0 : 1,
      score: `${g.score[0]}–${g.score[1]}`,
      detail: `Longest rally ${g.longestRally}`,
    });
}
