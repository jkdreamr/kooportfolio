/**
 * The scoreboard strip across the top of the frame: `SF 14 | Q3 0:38 | SEA 10`
 * at 2× in our 5×7 face on team-colour blocks, and `2ND & 6 · SEA 34` under
 * it. Repainted only when its text changes; `boardRows` also feeds the
 * aria-live mirror and the stadium's 3D scoreboard.
 */
import { lab } from "../../core/football/teams";
import type { GameState, NflTeam } from "../../core/football";
import { C } from "./atlas";
import { BOARD_H, LW } from "./camera";
import { bigWidth, drawBig } from "./font";

const ORD = ["", "1ST", "2ND", "3RD", "4TH"];
export const clockText = (s: number) => {
  const t = Math.ceil(Math.max(0, s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
/** Where the ball is: `SF 34` on our side, `SEA 34` on theirs, `50` at midfield. */
export function ballOnText(los: number, us: string, them: string) {
  const y = Math.round(los);
  if (y === 50) return "50";
  return y < 50 ? `${us} ${y}` : `${them} ${100 - y}`;
}

export type BoardData = { us: string; usScore: number; them: string; themScore: number; mid: string; row2: string; poss: 0 | 1 | -1 };

export function boardData(s: GameState, teams: readonly [NflTeam, NflTeam]): BoardData {
  const us = teams[0].abbr,
    them = teams[1].abbr;
  const vs = s.mode === "versus";
  const mid = vs ? (s.drive >= 6 ? "OVERTIME" : `DRIVE ${s.drive + 1} OF 6`) : s.mode === "daily" ? clockText(s.clock) : s.mode === "tutorial" ? "PRACTICE" : `Q${Math.min(4, s.quarter)} ${clockText(s.clock)}`;
  let row2: string;
  let poss: 0 | 1 | -1 = vs ? s.poss : 0;
  const off = teams[vs ? s.poss : 0].abbr,
    def = teams[vs ? 1 - s.poss : 1].abbr;
  if (s.phase === "rival") {
    const what = s.rivalPoints === 7 ? "TOUCHDOWN" : s.rivalPoints === 3 ? "FIELD GOAL" : "PUNT";
    row2 = `${them} DRIVE · ${s.rivalPlays} PLAYS · ${s.rivalYards} YDS · ${what}`;
    poss = 1;
  } else if (s.phase === "kick") row2 = s.kick === "pat" ? "EXTRA POINT" : s.kick === "tie" ? "KICK TO WIN" : `${s.kickYards} YD FIELD GOAL`;
  else if (s.phase === "over") {
    row2 = "FINAL";
    poss = -1;
  } else row2 = `${ORD[s.down]} & ${s.toGo >= 100 - s.los ? "GOAL" : Math.max(1, Math.round(s.toGo))} · ${ballOnText(s.los, off, def)}`;
  return { us, usScore: s.score[0], them, themScore: s.score[1], mid, row2, poss };
}

/** [us, mid, them, row 2] as plain text. */
export function boardRows(s: GameState, teams: readonly [NflTeam, NflTeam]): [string, string, string, string] {
  const d = boardData(s, teams);
  return [`${d.us} ${d.usScore}`, d.mid, `${d.them} ${d.themScore}`, d.row2];
}

const light = (hex: string) => lab(hex)[0] > 60;
const BLOCK = 92;

/** Paints the strip (LW × BOARD_H) into `canvas`. */
export function paintBoard(canvas: HTMLCanvasElement, d: BoardData, teams: readonly [NflTeam, NflTeam]): void {
  if (canvas.width !== LW) canvas.width = LW;
  if (canvas.height !== BOARD_H) canvas.height = BOARD_H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = C.navy;
  g.fillRect(0, 0, LW, BOARD_H);
  // Team blocks: left the 49ers, right the opponent.
  for (const side of [0, 1] as const) {
    const t = teams[side];
    const x0 = side === 0 ? 0 : LW - BLOCK;
    g.fillStyle = t.primary;
    g.fillRect(x0, 0, BLOCK, 18);
    g.fillStyle = t.id === "sf" ? C.gold : t.trim;
    g.fillRect(side === 0 ? BLOCK - 2 : x0, 0, 2, 18);
    const ink = light(t.primary) ? C.ink : C.chalk;
    const shadow = light(t.primary) ? "#ffffff88" : "#00000066";
    const abbr = side === 0 ? d.us : d.them,
      score = String(side === 0 ? d.usScore : d.themScore);
    const ax = side === 0 ? x0 + 6 : x0 + BLOCK - 6 - bigWidth(abbr, 2);
    const sx = side === 0 ? x0 + BLOCK - 8 - bigWidth(score, 2) : x0 + 8;
    drawBig(g, abbr, ax + 1, 3, shadow, 2);
    drawBig(g, abbr, ax, 2, ink, 2);
    drawBig(g, score, sx + 1, 3, shadow, 2);
    drawBig(g, score, sx, 2, ink, 2);
    // Possession: a small ball beside the abbreviation.
    if (d.poss === side) {
      const bx = side === 0 ? ax + bigWidth(abbr, 2) + 4 : ax - 9;
      g.fillStyle = C.ink;
      g.fillRect(bx - 1, 6, 7, 5);
      g.fillStyle = C.ball;
      g.fillRect(bx, 7, 5, 3);
      g.fillStyle = C.lace;
      g.fillRect(bx + 2, 8, 1, 1);
    }
  }
  // Clock in the middle, the gold rule, row 2.
  const ms = bigWidth(d.mid, 2) <= LW - 2 * BLOCK - 8 ? 2 : 1;
  drawBig(g, d.mid, Math.round((LW - bigWidth(d.mid, ms)) / 2), ms === 2 ? 2 : 6, C.amber, ms);
  g.fillStyle = C.gold;
  g.fillRect(0, 18, LW, 1);
  g.fillStyle = C.night;
  g.fillRect(0, 19, LW, BOARD_H - 19);
  let text = d.row2;
  while (bigWidth(text) > LW - 8 && text.includes(" · ")) text = text.replace(" · ", "·");
  drawBig(g, text, Math.round((LW - bigWidth(text)) / 2), 19, C.chalk);
}
