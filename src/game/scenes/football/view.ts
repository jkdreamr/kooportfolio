/**
 * Canvas 2D renderer for the landscape pixel frame (320×180). Side-on: the
 * 49ers drive left to right, field x runs down the screen. One blit of the
 * field window, the crowd band, ≤ 40 sprite blits, the board strip; or the
 * kick screen (kick.ts). Whole pixels, no allocation per frame.
 */
import { ballZ, flightTime, leadPoint, MAN0, MAX_RANGE, OPEN_SAFE, QB, routeEnd, routePos, SAFETY, SLOTS, T1, TARGETS, type GameState, type NflTeam } from "../../core/football";
import { throwOpenness } from "../../core/football/throw";
import { C, CROWD_H, CROWD_W, FAR_H, STRIP_H, STRIP_W, stripX, type Atlas } from "./atlas";
import { BOARD_H, FIELD_TOP, LH, LW, PX_PER_YD, screenX, screenY } from "./camera";
import { bigWidth, drawBig, drawMicro } from "./font";
import { CELL, FLAT, type FrameName } from "./sprites";
import { drawKick, type KickRun } from "./kick";
import { showsAim, showsLeadHint, tintFor } from "./throwView";

export type Aim = {
  /** None, a charge (held number, Space or a press on a receiver), or the slingshot. */
  kind: 0 | 1 | 2;
  /** 1 charging (slingshot: no receiver in reach), 2 perfect now, 3 late / on target, 4 over (long; charge only: the slingshot's magnet keeps it on the band). */
  state: 0 | 1 | 2 | 3 | 4;
  /** Charge: 0…1 on the way to the marker, > 1 past it. */
  fill: number;
  /** The receiver (1–4; slingshot 0 = none in reach). */
  to: number;
  /** The charge's lead point, or the slingshot's raw pull point (field yd). */
  x: number;
  y: number;
  /** Where an overthrown ball lands (state 4). */
  landX: number;
  landY: number;
  power: number;
  pStar: number;
  /** The lead point the throw takes (charge: x, y; slingshot: the magnet's). */
  mx: number;
  my: number;
  magnet: boolean;
  /** The last release's pop text: grade (2 perfect, 4 long, 5 pump fake; others draw nothing; −1 none), when (view clock s; −1 = not drawn yet), where (field yd). */
  pop: number;
  popAt: number;
  popX: number;
  popY: number;
};

export type ViewState = {
  /** Field y (yd) at the frame's left edge. */
  camY: number;
  atlas: Atlas;
  field: HTMLCanvasElement;
  crowd: HTMLCanvasElement;
  board: HTMLCanvasElement;
  /** The 49ers and the opponent (versus: [P1, P2]). */
  teams: [NflTeam, NflTeam];
  /** Which team has the ball (0 until versus sets it). */
  poss: 0 | 1;
  aim: Aim;
  hover: number;
  /** Show the selection ring and number badges (keyboard). */
  keys: boolean;
  /** Coach words over the marker while charging (until three charged throws). */
  coach?: boolean;
  shakeX: number;
  shakeY: number;
  /** Seconds since the last throw / catch / tackle (frame choice). */
  throwT: number;
  catchT: number;
  cheer: boolean;
  /** Seconds left of the touchdown crowd flash. */
  flash: number;
  /** Seconds of wall time, for idle and crowd animation. */
  time: number;
  /** The kick screen, while one is running. */
  kick: KickRun | null;
  /** 0…1 column wipe into / out of the kick screen. */
  wipe: number;
  /** Local versus: the offence's throw keys (receiver tags) and the two players' colours. */
  vs?: { keys: string[]; colours: readonly [string, string] };
};

const order = new Int8Array(SLOTS);
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const RUN: FrameName[] = ["run0", "run1", "run2", "run3"];
const BACK: FrameName[] = ["back0", "back1"];

/** Frame px of field x (down the screen) and field y (across). */
export const viewX = (v: ViewState, y: number) => screenX(y, v.camY) + v.shakeX;
export const viewY = (v: ViewState, x: number) => screenY(x) + v.shakeY;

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

function frameFor(s: GameState, v: ViewState, i: number, offence: boolean): FrameName {
  const ph = s.phase;
  if (s.state[i] === 2) return "down";
  if (i === QB && v.throwT < 0.12) return "throw0";
  if (i === QB && v.throwT < 0.32) return "throw1";
  if (ph === "dead" && s.end === "dive" && i === s.carrier) return "dive";
  if (i === s.carrier && i !== QB && v.catchT < 0.3) return "catch";
  if (ph === "run" && i === s.carrier && s.jukeT > 0) return "juke";
  if (v.cheer && offence) return Math.floor(v.time * 4) & 1 ? "cheer0" : "cheer1";
  if (ph === "air" && (i === s.thrownTo || (!offence && i >= MAN0 && i < MAN0 + TARGETS)) && s.ball[8] - s.ball[7] < 0.35) return "catch";
  if (!offence && ph === "run" && s.carrier >= 0 && Math.hypot(s.x[i] - s.x[s.carrier], s.y[i] - s.y[s.carrier]) < 1.6) return "tackle";
  const live = ph === "live" || ph === "air" || ph === "run";
  const speed = Math.hypot(s.vx[i], s.vy[i]);
  if (!live || speed < 0.6) return Math.floor(v.time * 1.6 + i * 0.37) & 1 ? "idle1" : "idle0";
  // Defenders moving away from the ball while facing it: a backpedal.
  if (!offence && s.vy[i] > 0.3 && ph === "live") return BACK[Math.floor(s.anim[i] * 1.2) & 1];
  return RUN[Math.floor(s.anim[i] * 1.4) & 3];
}

/** Draws the board strip into the frame. */
function blitBoard(g: CanvasRenderingContext2D, v: ViewState) {
  g.drawImage(v.board, 0, 0, LW, BOARD_H, 0, 0, LW, BOARD_H);
}

export function drawFrame(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const atlas = v.atlas;
  g.imageSmoothingEnabled = false;
  if (v.kick && v.wipe >= 1) {
    drawKick(g, v.kick, v);
    blitBoard(g, v);
    return;
  }
  // Field window and the crowd band (0.6× parallax, two frames while cheering or flashing).
  const camPx = Math.round(v.camY * PX_PER_YD);
  const srcX = Math.max(0, Math.min(STRIP_W - LW, stripX(v.camY)));
  g.fillStyle = C.night;
  g.fillRect(0, 0, LW, LH);
  g.drawImage(v.field, srcX, 0, LW, STRIP_H, v.shakeX, BOARD_H + v.shakeY, LW, STRIP_H);
  const crowdX = Math.max(0, Math.min(CROWD_W - LW, Math.round((camPx + 60) * 0.6)));
  const roar = v.flash > 0 || v.cheer ? Math.floor(v.time * 6) & 1 : 0;
  g.drawImage(v.crowd, crowdX, roar * CROWD_H, LW, CROWD_H, 0, BOARD_H, LW, CROWD_H);
  if (v.flash > 0 && Math.floor(v.flash * 10) & 1) {
    g.fillStyle = v.teams[0].primary;
    g.globalAlpha = 0.35;
    g.fillRect(0, BOARD_H, LW, CROWD_H);
    g.globalAlpha = 1;
  }
  const fy0 = FIELD_TOP + v.shakeY,
    fh = 28 * PX_PER_YD;
  // Line of scrimmage (blue) and the line to gain (amber), full field height; the down marker on the far side.
  const showLines = s.phase !== "kick" && s.phase !== "over" && s.phase !== "rival";
  if (showLines) {
    g.fillStyle = C.losBlue;
    g.fillRect(viewX(v, s.los), fy0, 1, fh);
    const gain = s.los + s.toGo;
    if (gain < 100) {
      const x = viewX(v, gain);
      g.fillStyle = C.amber;
      g.fillRect(x, fy0, 1, fh);
      // The chain crew's pole with the down on a box.
      g.fillStyle = C.ink;
      g.fillRect(x - 3, BOARD_H + FAR_H - 9 + v.shakeY, 7, 8);
      g.fillStyle = C.amber;
      g.fillRect(x - 2, BOARD_H + FAR_H - 8 + v.shakeY, 5, 6);
      drawMicro(g, DIGITS[Math.min(4, s.down)], x - 1, BOARD_H + FAR_H - 8 + v.shakeY, C.ink);
    }
  }
  // Pre-snap: the picked play's routes as dotted chalk (never in versus: the pick is secret).
  if (s.phase === "presnap" && s.mode !== "versus") {
    g.fillStyle = C.chalk;
    for (let i = T1; i < T1 + TARGETS; i++) {
      const end = routeEnd(s.route[i]) + 0.35;
      const len = Math.min(end, 2.6);
      for (let t = 0.1; t < len; t += 0.1) {
        const o = routePos(s.route[i], s.side[i], t);
        g.fillRect(viewX(v, Math.min(109, s.ay[i] + o[1])), viewY(v, Math.max(0.6, Math.min(27.4, s.ax[i] + o[0]))), 1, 1);
      }
      const o = routePos(s.route[i], s.side[i], len);
      g.fillRect(viewX(v, Math.min(109, s.ay[i] + o[1])) - 1, viewY(v, Math.max(0.6, Math.min(27.4, s.ax[i] + o[0]))) - 1, 3, 3);
    }
  }
  if (s.phase === "rival") {
    blitBoard(g, v);
    return;
  }
  // Depth order: farther (smaller field x, higher on screen) first.
  for (let i = 0; i < SLOTS; i++) {
    let j = i;
    while (j > 0 && s.x[order[j - 1]] > s.x[i]) {
      order[j] = order[j - 1];
      j--;
    }
    order[j] = i;
  }
  for (let n = 0; n < SLOTS; n++) {
    const i = order[n];
    g.drawImage(atlas.canvas, atlas.shadowX, atlas.shadowY, 14, 4, viewX(v, s.y[i]) - 7, viewY(v, s.x[i]) - 2, 14, 4);
  }
  // Rings under receivers: the keyboard selection and the pointer hover.
  const live = s.phase === "live" || s.phase === "presnap";
  if (live && v.keys) ring(g, viewX(v, s.y[s.selected]), viewY(v, s.x[s.selected]), C.amber, 8);
  if (live && v.hover >= T1) {
    // Pointer and touch: the hover ring carries the coverage tint (no badges there).
    // Not while aiming: then red means "too long".
    const open = !v.keys && s.phase === "live" && v.aim.kind === 0 && tintFor(s.mode, s.rival, true) ? throwOpenness(s, v.hover) : 1;
    ring(g, viewX(v, s.y[v.hover]), viewY(v, s.x[v.hover]), open >= OPEN_SAFE ? C.go : open < 0.5 ? C.stop : C.chalk, 9);
  }
  // Keyboard, before a press: a faint ground line to where the selected receiver will be.
  if (s.phase === "live" && v.aim.kind === 0 && showsLeadHint(s.mode, v.keys)) leadHint(g, s, v);
  for (let n = 0; n < SLOTS; n++) {
    const i = order[n];
    const offence = i < MAN0;
    const team = (offence ? 0 : 1) ^ v.poss;
    const fr = frameFor(s, v, i, offence);
    // The offence faces downfield (right); the defence faces it.
    const k = atlas.index(team, i, offence, fr);
    const flat = FLAT.has(fr);
    const x = viewX(v, s.y[i]) - (CELL >> 1),
      y = viewY(v, s.x[i]) - (flat ? CELL - 3 : CELL - 1);
    g.drawImage(atlas.canvas, atlas.sx[k], atlas.sy[k], CELL, CELL, x, y, CELL, CELL);
  }
  // Number badges over the four targets (keyboard), selected one in amber. Live: tinted by
  // coverage, green + underline = open, red + strike = covered (tiers in throwView).
  if (live && v.keys)
    for (let i = T1; i < T1 + TARGETS; i++) {
      const x = viewX(v, s.y[i]) - 2,
        y = Math.max(BOARD_H + 2, viewY(v, s.x[i]) - CELL - 7);
      const sel = i === s.selected;
      const open = s.phase === "live" && tintFor(s.mode, s.rival, sel) ? throwOpenness(s, i) : 1;
      const bg = open >= OPEN_SAFE ? C.go : open < 0.5 ? C.stop : sel ? C.amber : C.ink;
      if (sel) {
        g.fillStyle = C.amber;
        g.fillRect(x - 2, y - 2, 7, 9);
      }
      g.fillStyle = bg;
      g.fillRect(x - 1, y - 1, 5, 7);
      drawMicro(g, DIGITS[i], x, y, bg === C.ink ? C.chalk : C.ink);
      if (open >= OPEN_SAFE) {
        g.fillStyle = C.go;
        g.fillRect(x - 2, y + 8, 7, 1);
      } else if (open < 0.5) {
        g.fillStyle = C.ink;
        g.fillRect(x - 2, y + 2, 7, 1);
      }
    }
  if (v.vs && s.mode === "versus") drawVsTags(g, s, v);
  // The ball.
  if (s.phase === "air") {
    const bx = viewX(v, s.ball[1]),
      by = viewY(v, s.ball[0]);
    g.fillStyle = C.shadow;
    g.fillRect(bx - 2, by, 4, 1);
    const lift = Math.round(s.ball[2] * 3);
    const spin = Math.floor(s.ball[7] * 14) & 3;
    g.drawImage(atlas.canvas, atlas.ballX + spin * 6, atlas.ballY, 5, 3, bx - 2, by - lift - 1, 5, 3);
    ring(g, viewX(v, s.ball[6]), viewY(v, s.ball[5]), C.amber, 5);
  } else if (s.phase === "run" || s.phase === "live" || s.phase === "dead" || s.phase === "presnap") {
    const c = s.phase === "presnap" ? QB : s.carrier >= 0 ? s.carrier : QB;
    const qbCocked = c === QB && v.throwT >= 0.32 && s.phase === "live";
    g.drawImage(atlas.canvas, atlas.ballX, atlas.ballY, 5, 3, viewX(v, s.y[c]) + (qbCocked ? -2 : 2), viewY(v, s.x[c]) - (qbCocked ? 13 : 9), 5, 3);
  }
  // Aim: the charge or the slingshot (dots spaced by time, lifted by height), then the pop text.
  if (showsAim(s.mode)) {
    if (s.phase === "live" && v.aim.kind) drawAim(g, s, v);
    drawPop(g, v);
  }
  blitBoard(g, v);
  // The column wipe into the kick screen.
  if (v.kick && v.wipe > 0) {
    const cols = Math.ceil(v.wipe * 16);
    g.fillStyle = C.night;
    for (let c = 0; c < 16; c++) if (c < cols) g.fillRect(c * 20, BOARD_H, 20, LH - BOARD_H);
  }
}

/** Versus: each receiver wears its throw key; the QB and the safety wear P1 / P2 in their colours. */
function drawVsTags(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const vs = v.vs!;
  const tag = (i: number, text: string, bg: string, fg: string) => {
    const w = text.length * 6 + 3;
    const x = viewX(v, s.y[i]) - (w >> 1),
      y = Math.max(BOARD_H + 1, viewY(v, s.x[i]) - CELL - 9);
    g.fillStyle = C.ink;
    g.fillRect(x - 1, y - 1, w + 2, 11);
    g.fillStyle = bg;
    g.fillRect(x, y, w, 9);
    drawBig(g, text, x + 2, y + 1, fg);
  };
  const off = s.poss,
    def = 1 - s.poss;
  if (s.phase === "presnap" || s.phase === "live")
    for (let i = T1; i < T1 + TARGETS; i++) tag(i, vs.keys[i - 1] ?? String(i), vs.colours[off], C.ink);
  if (s.phase !== "run" || s.carrier === QB) tag(QB, off ? "P2" : "P1", vs.colours[off], C.ink);
  tag(SAFETY, def ? "P2" : "P1", vs.colours[def], C.ink);
}

/** A ground ellipse of half-width w (whole pixels, no allocation). */
function ellipse(g: CanvasRenderingContext2D, cx: number, cy: number, colour: string, w: number) {
  const h = Math.max(2, Math.round(w * 0.4));
  const n = Math.max(16, w * 8);
  g.fillStyle = colour;
  for (let k = 0; k < n; k++) {
    const t = (k / n) * Math.PI * 2;
    g.fillRect(Math.round(cx + Math.cos(t) * w), Math.round(cy + Math.sin(t) * h), 1, 1);
  }
}
function cross(g: CanvasRenderingContext2D, cx: number, cy: number, colour: string) {
  g.fillStyle = colour;
  for (let k = -2; k <= 2; k++) {
    g.fillRect(cx + k, cy + k, 1, 1);
    g.fillRect(cx + k, cy - k, 1, 1);
  }
}
/** Text in the big face on an ink box, centred on x, clamped inside the field part of the frame. */
function label(g: CanvasRenderingContext2D, text: string, cx: number, y: number, colour: string) {
  const w = bigWidth(text);
  const x = Math.max(3, Math.min(LW - w - 3, cx - (w >> 1))),
    yy = Math.max(BOARD_H + 3, Math.min(LH - 10, y));
  g.fillStyle = C.ink;
  g.fillRect(x - 2, yy - 2, w + 4, 11);
  drawBig(g, text, x, yy, colour);
}

function leadHint(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const qx = s.x[QB],
    qy = s.y[QB];
  const l = leadPoint(s, s.selected);
  const lx = l[0],
    ly = l[1];
  g.fillStyle = C.shadow;
  for (let n = 2; n < 20; n += 2) g.fillRect(viewX(v, qy + ((ly - qy) * n) / 20), viewY(v, qx + ((lx - qx) * n) / 20), 1, 1);
  ellipse(g, viewX(v, ly), viewY(v, lx), C.chalkDim, 5);
}

/**
 * The charge and the slingshot. A charge runs a bright fill along the arc to
 * the landing marker while a ring closes on it: green (double ring) = let go
 * now; amber single ring = late, still on target; red, with the arc running
 * on to an × where the ball will land = too long.
 */
function drawAim(g: CanvasRenderingContext2D, s: GameState, v: ViewState) {
  const a = v.aim;
  const qx = s.x[QB],
    qy = s.y[QB];
  const off = a.state === 4;
  const magnet = a.kind === 1 || a.magnet;
  // The arc ends where the ball will come down.
  const ex = off ? a.landX : magnet ? a.mx : a.x,
    ey = off ? a.landY : magnet ? a.my : a.y;
  const d = Math.min(MAX_RANGE, Math.hypot(ex - qx, ey - qy));
  const T = flightTime(d);
  const colour = a.kind === 2 && a.state !== 2 ? C.chalk : STATE_COLOUR[a.state];
  // Charge: dots up to the fill are bright, the rest dim; the slingshot is lit all along. A dot every ~3 px.
  const lit = a.kind === 1 && a.state === 1 ? Math.min(1, a.fill) : 1;
  const N = Math.max(20, Math.min(60, Math.round((Math.hypot(ex - qx, ey - qy) * PX_PER_YD) / 3)));
  for (let n = 1; n <= N; n++) {
    const t = (n / N) * T;
    const k = n / N;
    const x = viewX(v, qy + (ey - qy) * k),
      y = viewY(v, qx + (ex - qx) * k);
    if (n % 3 === 0) {
      g.fillStyle = C.shadow;
      g.fillRect(x, y, 1, 1);
    }
    const z = y - Math.round(ballZ(t, T) * 3);
    if (k <= lit) {
      g.fillStyle = colour;
      g.fillRect(x, z, 2, 2);
    } else {
      g.fillStyle = C.chalkDim;
      g.fillRect(x, z, 2, 1);
    }
  }
  if (a.kind === 1 && a.state === 1) {
    // The charge's head.
    const k = lit;
    const x = viewX(v, qy + (ey - qy) * k),
      y = viewY(v, qx + (ex - qx) * k) - Math.round(ballZ(k * T, T) * 3);
    g.fillStyle = C.ink;
    g.fillRect(x - 2, y - 2, 5, 5);
    g.fillStyle = C.amber;
    g.fillRect(x - 1, y - 1, 3, 3);
  }
  if (!magnet) {
    ring(g, viewX(v, ey), viewY(v, ex), C.amber, 6);
    return;
  }
  // The landing marker at the lead point.
  const mx = viewX(v, a.my),
    my = viewY(v, a.mx);
  if (a.state === 2) {
    ellipse(g, mx, my, C.go, 8);
    ellipse(g, mx, my, C.go, 11);
  } else {
    ellipse(g, mx, my, C.chalk, 8);
    // The closing ring: it reaches the marker when the charge does.
    if (a.kind === 1 && a.state === 1) ellipse(g, mx, my, C.amber, 8 + Math.round(12 * (1 - Math.min(1, a.fill))));
  }
  if (off) {
    // Where it comes down (kept inside the frame when it sails out of bounds).
    const lx = Math.max(6, Math.min(LW - 7, viewX(v, a.landY))),
      ly = Math.max(FIELD_TOP + 3, Math.min(LH - 4, viewY(v, a.landX)));
    ellipse(g, lx, ly, C.stop, 5);
    cross(g, lx, ly, C.stop);
    if (a.to >= T1) ring(g, viewX(v, s.y[a.to]), viewY(v, s.x[a.to]), C.stop, 9);
  }
  // Coach words under the marker (the tutorial card sits over the top of the field), else above the receiver's badge.
  if (a.kind === 1 && v.coach) {
    const ry = a.to >= T1 ? viewY(v, s.x[a.to]) : my;
    const below = Math.max(my + 6, ry >= my && ry - my < CELL + 20 ? ry + 4 : 0);
    const top = below <= LH - 12 ? below : Math.min(my, ry) - CELL - 20;
    label(g, COACH[a.state], mx, top, a.state === 3 ? C.chalk : colour);
  }
}

/** By aim state (charge: 1 charging, 2 perfect, 3 late, 4 long; the slingshot draws 1 and 3 in chalk). */
const STATE_COLOUR = ["", C.amber, C.go, C.amber, C.stop];
const COACH = ["", "HOLD", "LET GO", "LATE", "TOO LONG"];
/** By grade: PERFECT, LONG, PUMP FAKE. */
const POP = ["", "", "PERFECT", "", "LONG", "PUMP FAKE"];
const POP_COLOUR = ["", "", C.go, "", C.stop, C.chalk];

/** 0.7 s after a release: PERFECT / LONG at the landing point, PUMP FAKE at the QB. */
function drawPop(g: CanvasRenderingContext2D, v: ViewState) {
  const a = v.aim;
  if (a.pop < 0) return;
  // The view's clock (capped per frame), so a hitch cannot swallow the text.
  if (a.popAt < 0) a.popAt = v.time;
  if (v.time - a.popAt > 0.7) {
    a.pop = -1;
    return;
  }
  if (POP[a.pop]) label(g, POP[a.pop], viewX(v, a.popY), viewY(v, a.popX) - (a.pop === 5 ? 34 : 22), POP_COLOUR[a.pop]);
}

/** Frame px of receiver i's body centre, for pointer hit tests. */
export function receiverAt(v: ViewState, s: GameState, i: number, out: Float64Array) {
  out[0] = viewX(v, s.y[i]);
  out[1] = viewY(v, s.x[i]) - 9;
  return out;
}

/** "GOOD!" style banner across the field (kick results, touchdowns). */
export function banner(g: CanvasRenderingContext2D, text: string, colour: string) {
  const w = text.length * 12 - 2;
  const x = (LW - w) >> 1,
    y = 92;
  g.fillStyle = C.night;
  g.fillRect(x - 6, y - 4, w + 12, 22);
  drawBig(g, text, x + 1, y + 1, C.ink, 2);
  drawBig(g, text, x, y, colour, 2);
}
