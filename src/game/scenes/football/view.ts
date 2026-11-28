/**
 * Canvas 2D renderer for the pixel field. One low-res frame per animation
 * frame: one blit of the field window, ≤ 40 sprite blits and the board.
 * All coordinates are whole pixels; no allocation per frame.
 */
import { ballZ, flightTime, MAN0, MAX_RANGE, QB, routeEnd, routePos, SLOTS, T1, TARGETS, type GameState } from "../../core/football";
import { C, FIELD_X0, STRIP_H, STRIP_W, stripY, type Atlas } from "./atlas";
import { BOARD_H } from "./board";
import { PX_PER_YD } from "./camera";
import { drawMicro } from "./font";
import { SPRITE_H, SPRITE_W, type FrameName } from "./sprites";

export type Aim = {
  /** "none", a keyboard power hold at the selected receiver, or a drag/pointer aim at (x, y). */
  kind: 0 | 1 | 2;
  x: number;
  y: number;
  power: number;
  /** p* for the selected receiver (the notch). */
  pStar: number;
};

export type ViewState = {
  LW: number;
  LH: number;
  /** Field y (yd) at the frame's bottom edge. */
  camY: number;
  atlas: Atlas;
  field: HTMLCanvasElement;
  board: HTMLCanvasElement;
  aim: Aim;
  hover: number;
  /** Show the selection ring and number badges (keyboard). */
  keys: boolean;
  shakeX: number;
  shakeY: number;
  /** Seconds since the last throw / catch (frame choice). */
  throwT: number;
  catchT: number;
  cheer: boolean;
  /** Ticks of the clock for the run cycle. */
  time: number;
};

const order = new Int8Array(SLOTS);
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const FRAMES_RUN: FrameName[] = ["run0", "run1", "run2", "run3"];

function srcLeft(LW: number) {
  return (STRIP_W - LW) >> 1;
}
function srcTop(v: ViewState) {
  const top = v.camY + v.LH / PX_PER_YD;
  return Math.max(0, Math.min(STRIP_H - v.LH, stripY(top)));
}
/** Frame px of field x. */
export const viewX = (v: ViewState, x: number) => Math.round(FIELD_X0 + x * PX_PER_YD) - srcLeft(v.LW) + v.shakeX;
/** Frame px of field y. */
export const viewY = (v: ViewState, y: number) => stripY(y) - srcTop(v) + v.shakeY;
/** Field position of a frame pixel (pointer mapping). */
export const fieldAtX = (v: ViewState, px: number) => (px + srcLeft(v.LW) - FIELD_X0) / PX_PER_YD;
export const fieldAtY = (v: ViewState, py: number) => 110 - (py + srcTop(v)) / PX_PER_YD;

function ring(g: CanvasRenderingContext2D, cx: number, cy: number, colour: string, w = 7) {
  g.fillStyle = colour;
  g.fillRect(cx - w + 2, cy - 2, 2 * w - 3, 1);
  g.fillRect(cx - w + 2, cy + 2, 2 * w - 3, 1);
  g.fillRect(cx - w, cy - 1, 1, 3);
  g.fillRect(cx + w - 1, cy - 1, 1, 3);
  g.fillRect(cx - w + 1, cy - 1, 1, 1);
  g.fillRect(cx + w - 2, cy - 1, 1, 1);
  g.fillRect(cx - w + 1, cy + 1, 1, 1);
  g.fillRect(cx + w - 2, cy + 1, 1, 1);
}

function frameFor(s: GameState, v: ViewState, i: number): FrameName {
  if (i === QB && v.throwT < 0.25) return "throw";
  if (i === s.carrier && v.catchT < 0.3 && i !== QB) return "catch";
  if (v.cheer && i < MAN0) return "cheer";
  const moving = Math.hypot(s.vx[i], s.vy[i]) > 0.6 && (s.phase === "live" || s.phase === "air" || s.phase === "run");
  if (!moving) return "idle";
  return FRAMES_RUN[Math.floor(s.anim[i] * 1.4) & 3];
}

export function drawFrame(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const { LW, LH, atlas } = v;
  g.imageSmoothingEnabled = false;
  g.fillStyle = C.sideline;
  g.fillRect(0, 0, LW, LH);
  g.drawImage(v.field, srcLeft(LW), srcTop(v), LW, LH, v.shakeX, v.shakeY, LW, LH);
  const fx0 = viewX(v, 0),
    fx1 = viewX(v, 28);
  // Line of scrimmage (chalk blue) and the line to gain (amber).
  const showLines = s.phase !== "kick" && s.phase !== "over" && s.phase !== "rival";
  if (showLines) {
    g.fillStyle = C.losBlue;
    g.fillRect(fx0, viewY(v, s.los), fx1 - fx0, 1);
    const gain = s.los + s.toGo;
    if (gain < 100) {
      g.fillStyle = C.amber;
      g.fillRect(fx0, viewY(v, gain), fx1 - fx0, 1);
      // The down marker: a real pole on the near sideline, its number on it.
      const py = viewY(v, gain);
      g.drawImage(atlas.canvas, atlas.poleX, atlas.poleY, 3, 12, fx0 - 7, py - 11, 3, 12);
      g.fillStyle = C.ink;
      g.fillRect(fx0 - 9, py - 18, 7, 7);
      drawMicro(g, DIGITS[Math.min(4, s.down)], fx0 - 7, py - 17, C.amber);
    }
  }
  // Pre-snap: the picked play's routes as dotted chalk.
  if (s.phase === "presnap") {
    g.fillStyle = C.chalk;
    for (let i = T1; i < T1 + TARGETS; i++) {
      const end = routeEnd(s.route[i]) + 0.35;
      const len = Math.min(end, 2.6);
      for (let t = 0.08; t < len; t += 0.08) {
        const o = routePos(s.route[i], s.side[i], t);
        const x = viewX(v, Math.max(0.6, Math.min(27.4, s.ax[i] + o[0]))),
          y = viewY(v, Math.min(109, s.ay[i] + o[1]));
        g.fillRect(x, y, 1, 1);
      }
      // Arrow head: a 3-px block at the end.
      const o = routePos(s.route[i], s.side[i], len);
      g.fillRect(viewX(v, s.ax[i] + o[0]) - 1, viewY(v, Math.min(109, s.ay[i] + o[1])) - 1, 3, 3);
    }
  }
  // Between possessions (the rival's drive) the field is empty under the ticker.
  if (s.phase === "rival") {
    g.drawImage(v.board, 0, 0, v.board.width, BOARD_H, ((LW - v.board.width) >> 1) | 0, 2, v.board.width, BOARD_H);
    return;
  }
  // Depth order: farther up the field first.
  for (let i = 0; i < SLOTS; i++) {
    let j = i;
    while (j > 0 && s.y[order[j - 1]] < s.y[i]) {
      order[j] = order[j - 1];
      j--;
    }
    order[j] = i;
  }
  // Shadows, then bodies.
  for (let n = 0; n < SLOTS; n++) {
    const i = order[n];
    g.drawImage(atlas.canvas, atlas.shadowX, atlas.shadowY, 12, 4, viewX(v, s.x[i]) - 6, viewY(v, s.y[i]) - 2, 12, 4);
  }
  // Rings under receivers: the keyboard selection and the pointer hover.
  const live = s.phase === "live" || s.phase === "presnap";
  if (live && v.keys) ring(g, viewX(v, s.x[s.selected]), viewY(v, s.y[s.selected]), C.amber);
  if (live && v.hover >= T1) ring(g, viewX(v, s.x[v.hover]), viewY(v, s.y[v.hover]), C.chalk, 8);
  for (let n = 0; n < SLOTS; n++) {
    const i = order[n];
    const team = i < MAN0 ? 0 : 1;
    const k = atlas.index(team, i, team === 0, frameFor(s, v, i));
    const x = viewX(v, s.x[i]) - (SPRITE_W >> 1),
      y = viewY(v, s.y[i]) - SPRITE_H + 2;
    g.drawImage(atlas.canvas, atlas.sx[k], atlas.sy[k], SPRITE_W, SPRITE_H, x, y, SPRITE_W, SPRITE_H);
  }
  // Number badges over the four targets (keyboard), selected one in amber.
  if (live && v.keys)
    for (let i = T1; i < T1 + TARGETS; i++) {
      const x = viewX(v, s.x[i]) - 2,
        y = viewY(v, s.y[i]) - SPRITE_H - 6;
      g.fillStyle = i === s.selected ? C.amber : C.ink;
      g.fillRect(x - 1, y - 1, 5, 7);
      drawMicro(g, DIGITS[i], x, y, i === s.selected ? C.ink : C.chalk);
    }
  // The ball.
  if (s.phase === "air") {
    const bx = viewX(v, s.ball[0]),
      by = viewY(v, s.ball[1]);
    g.fillStyle = C.shadow;
    g.fillRect(bx - 1, by, 3, 1);
    const lift = Math.round(s.ball[2] * 3);
    g.drawImage(atlas.canvas, atlas.ballX, atlas.ballY, 4, 3, bx - 2, by - lift - 1, 4, 3);
    // Landing ring.
    ring(g, viewX(v, s.ball[5]), viewY(v, s.ball[6]), C.amber, 5);
  } else if (s.phase === "run" || s.phase === "live" || s.phase === "dead") {
    const c = s.carrier >= 0 ? s.carrier : QB;
    g.drawImage(atlas.canvas, atlas.ballX, atlas.ballY, 4, 3, viewX(v, s.x[c]) + 2, viewY(v, s.y[c]) - 9, 4, 3);
  }
  // Aim: the live lead arc (dots spaced by time, lifted by height) and its shadow.
  if (s.phase === "live" && v.aim.kind) drawAim(g, s, v);
  // Board.
  g.drawImage(v.board, 0, 0, v.board.width, BOARD_H, ((LW - v.board.width) >> 1) | 0, 2, v.board.width, BOARD_H);
}

function drawAim(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const qx = s.x[QB],
    qy = s.y[QB];
  const tx = v.aim.x,
    ty = v.aim.y;
  const d = Math.min(MAX_RANGE, Math.hypot(tx - qx, ty - qy));
  const T = flightTime(d);
  for (let n = 1; n <= 16; n++) {
    const t = (n / 16) * T;
    const k = n / 16;
    const gx = qx + (tx - qx) * k,
      gy = qy + (ty - qy) * k;
    const x = viewX(v, gx),
      y = viewY(v, gy);
    if (n % 2 === 0) {
      g.fillStyle = C.shadow;
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = C.chalk;
    g.fillRect(x, y - Math.round(ballZ(t, T) * 3), 1, 1);
  }
  ring(g, viewX(v, tx), viewY(v, ty), C.amber, 5);
  // Power meter under the QB with a moving notch at p*.
  if (v.aim.kind === 1) {
    const x = viewX(v, qx) - 9,
      y = viewY(v, qy) + 4;
    g.fillStyle = C.ink;
    g.fillRect(x, y, 19, 5);
    g.fillStyle = C.brickDark;
    g.fillRect(x + 1, y + 1, 17, 3);
    const band = Math.round(0.06 * 17);
    const notch = x + 1 + Math.round(Math.min(1, v.aim.pStar) * 16);
    g.fillStyle = "#6b8f3a";
    g.fillRect(Math.max(x + 1, notch - band), y + 1, Math.min(2 * band + 1, x + 18 - Math.max(x + 1, notch - band)), 3);
    g.fillStyle = C.amber;
    g.fillRect(x + 1, y + 2, Math.round(Math.min(1, v.aim.power) * 17), 1);
    g.fillStyle = C.chalk;
    g.fillRect(notch, y, 1, 5);
  }
}

/** Screen-space (frame px) position of receiver i, for pointer hit tests. */
export function receiverAt(v: ViewState, s: GameState, i: number, out: Float64Array) {
  out[0] = viewX(v, s.x[i]);
  out[1] = viewY(v, s.y[i]) - 7;
  return out;
}
