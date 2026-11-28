/**
 * The bulb scoreboard: two rows of our 5×7 face, amber on navy in a brick
 * frame. Repainted only when its text changes; `boardText` also feeds the
 * aria-live mirror and the 3D scoreboard.
 */
import { RIVALS, type GameState } from "../../core/football";
import { C, TEAMS } from "./atlas";
import { BIG_H, bigWidth, drawBig } from "./font";

const ORD = ["", "1ST", "2ND", "3RD", "4TH"];
export const clockText = (s: number) => {
  const t = Math.ceil(Math.max(0, s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
export function ballOnText(los: number) {
  const y = Math.round(los);
  if (y === 50) return "BALL ON 50";
  return y < 50 ? `BALL ON OWN ${y}` : `BALL ON OPP ${100 - y}`;
}
export const rivalBoardName = (s: GameState) => TEAMS[RIVALS[s.rival].id]?.board ?? RIVALS[s.rival].name.toUpperCase();

/** The two rows. `ticker` replaces row 2 during the rival drive. */
export function boardRows(s: GameState): [string, string, string, string] {
  const us = `LANTERNS ${s.score[0]}`,
    them = `${rivalBoardName(s)} ${s.score[1]}`;
  const mid = s.mode === "daily" ? clockText(s.clock) : s.mode === "tutorial" ? "PRACTICE" : `Q${Math.min(4, s.quarter)} ${clockText(s.clock)}`;
  let row2: string;
  if (s.phase === "rival") {
    const what = s.rivalPoints === 7 ? "TD" : s.rivalPoints === 3 ? "FG" : "PUNT";
    row2 = `${rivalBoardName(s)} ${what} · ${s.rivalPlays} PLAYS · ${s.rivalYards} YDS`;
  } else if (s.phase === "kick") row2 = s.kick === "pat" ? "EXTRA POINT" : s.kick === "tie" ? "KICK TO WIN" : `${s.kickYards} YD FIELD GOAL`;
  else if (s.phase === "over") row2 = "FINAL";
  else row2 = `${ORD[s.down]} & ${s.toGo >= 100 - s.los ? "GOAL" : Math.max(1, Math.round(s.toGo))} · ${ballOnText(s.los)}`;
  return [us, mid, them, row2];
}

export const BOARD_H = BIG_H * 2 + 7;

/** Paints the board into `canvas` (width = frame width). Returns the plain text. */
export function paintBoard(canvas: HTMLCanvasElement, width: number, rows: readonly string[]): void {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== BOARD_H) canvas.height = BOARD_H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = C.brick;
  g.fillRect(0, 0, width, BOARD_H);
  g.fillStyle = C.ink;
  g.fillRect(1, 1, width - 2, BOARD_H - 2);
  const [us, mid, them, row2] = rows;
  const y1 = 3,
    y2 = 3 + BIG_H + 2;
  drawBig(g, us, 4, y1, C.amber);
  drawBig(g, them, width - 4 - bigWidth(them), y1, C.amber);
  drawBig(g, mid, Math.round((width - bigWidth(mid)) / 2), y1, C.chalk);
  // Row 2 tightens its separators if it is wider than the board.
  let text = row2;
  while (bigWidth(text) > width - 8 && text.includes(" · ")) text = text.replace(" · ", "·");
  drawBig(g, text, Math.round((width - bigWidth(text)) / 2), y2, C.amber, 1, C.amberDim);
}
