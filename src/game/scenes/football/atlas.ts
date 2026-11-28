/**
 * Builds the sprite atlas (every frame × facing × team) and the 120-yard
 * field strip once per game, from the palette-indexed data in sprites.ts.
 * No image files, no network. Day palette only (dusk/night were cut).
 */
import { drawBig, bigWidth, drawMicro } from "./font";
import { BALL, FRAMES, POLE, SHADOW, SPRITE_H, SPRITE_W, spriteRows, type FrameName } from "./sprites";
import { PX_PER_YD } from "./camera";

/** Our fixed palette. */
export const C = {
  ink: "#10283e",
  chalk: "#f3ead2",
  chalkDim: "#cfd8b9",
  amber: "#f8d45c",
  amberDim: "#4a3f22",
  brick: "#ac2537",
  brickDark: "#7e1a2a",
  turfA: "#3f7a3a",
  turfB: "#4a8842",
  turfEdge: "#35652f",
  sideline: "#2d5429",
  losBlue: "#8fc6e8",
  shadow: "#1d3a1c",
  ball: "#7a4227",
  lace: "#f3ead2",
  face: "#8f9aa0",
  shoe: "#1b1f27",
  crowdA: "#24364a",
  crowdB: "#5b6e80",
  crowdC: "#c79a3a",
  bench: "#6b4a2e",
  post: "#f8d45c",
};

export type Team = { id: string; board: string; word: string; jersey: string; jerseyShade: string; helmet: string; helmetShade: string; stripe: string; pants: string; pantsShade: string; number: string };
export const TEAMS: Readonly<Record<string, Team>> = {
  lanterns: { id: "lanterns", board: "LANTERNS", word: "LANTERNS", jersey: C.brick, jerseyShade: C.brickDark, helmet: C.amber, helmetShade: "#c9a23c", stripe: C.ink, pants: C.chalk, pantsShade: "#d6c9a6", number: C.chalk },
  gulls: { id: "gulls", board: "GULLS", word: "GULLS", jersey: "#dfe7ea", jerseyShade: "#aebdc4", helmet: "#6f8794", helmetShade: "#50656f", stripe: C.chalk, pants: "#6f8794", pantsShade: "#50656f", number: "#3c5260" },
  foxes: { id: "foxes", board: "FOXES", word: "FOXES", jersey: "#d0662b", jerseyShade: "#9e4a1d", helmet: "#2c2a27", helmetShade: "#1a1917", stripe: C.chalk, pants: "#2c2a27", pantsShade: "#1a1917", number: C.chalk },
  herons: { id: "herons", board: "HERONS", word: "HERONS", jersey: "#3f7f8f", jerseyShade: "#2b5c68", helmet: "#dfe7ea", helmetShade: "#aebdc4", stripe: "#3f7f8f", pants: "#dfe7ea", pantsShade: "#aebdc4", number: C.chalk },
  coyotes: { id: "coyotes", board: "COYOTES", word: "COYOTES", jersey: "#b88a4a", jerseyShade: "#8a6533", helmet: "#5a3b26", helmetShade: "#3e2819", stripe: "#e0cda6", pants: "#e0cda6", pantsShade: "#bba67d", number: "#3e2819" },
  owls: { id: "owls", board: "OWLS", word: "OWLS", jersey: "#5b4a8b", jerseyShade: "#3f3364", helmet: "#2a2140", helmetShade: "#1a1429", stripe: C.amber, pants: "#cfc6e0", pantsShade: "#a49ac0", number: C.amber },
  "night-trains": { id: "night-trains", board: "TRAINS", word: "TRAINS", jersey: "#1f2a38", jerseyShade: "#131b25", helmet: "#3a4756", helmetShade: "#27313c", stripe: "#e8a33c", pants: "#3a4756", pantsShade: "#27313c", number: "#e8a33c" },
};
/** Skin tones, assigned by slot so a roster is not one tone. */
const SKIN = ["#e0b48c", "#b97f57", "#8a5a3b", "#f0c9a2", "#a06a48"];

const ROW = 36; // sprites per atlas row

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function paint(ctx: CanvasRenderingContext2D, rows: readonly string[], x: number, y: number, colours: Record<string, string>) {
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      if (ch === ".") continue;
      ctx.fillStyle = colours[ch] ?? C.ink;
      ctx.fillRect(x + c, y + r, 1, 1);
    }
}

export type Atlas = {
  canvas: HTMLCanvasElement;
  /** Source x/y of sprite (team, skin, facing, frame). */
  sx: Int16Array;
  sy: Int16Array;
  ballX: number;
  ballY: number;
  shadowX: number;
  shadowY: number;
  poleX: number;
  poleY: number;
  index: (team: number, skin: number, up: boolean, frame: FrameName) => number;
};

/** Teams packed into the atlas: 0 = us, 1 = the rival. */
export function buildAtlas(rivalId: string): Atlas {
  const teams = [TEAMS.lanterns, TEAMS[rivalId] ?? TEAMS.gulls];
  const n = teams.length * SKIN.length * 2 * FRAMES.length;
  const rowsN = Math.ceil(n / ROW) + 1;
  const canvas = makeCanvas(ROW * SPRITE_W, rowsN * SPRITE_H);
  const ctx = canvas.getContext("2d")!;
  const sx = new Int16Array(n),
    sy = new Int16Array(n);
  let k = 0;
  const frameIndex = new Map(FRAMES.map((f, i) => [f, i]));
  for (let t = 0; t < teams.length; t++)
    for (let s = 0; s < SKIN.length; s++)
      for (let f = 0; f < 2; f++)
        for (const name of FRAMES) {
          const tm = teams[t];
          const x = (k % ROW) * SPRITE_W,
            y = Math.floor(k / ROW) * SPRITE_H;
          paint(ctx, spriteRows(name, f === 0), x, y, {
            K: C.ink,
            H: tm.helmet,
            h: tm.helmetShade,
            T: tm.stripe,
            F: C.face,
            S: SKIN[s],
            J: tm.jersey,
            j: tm.jerseyShade,
            W: tm.number,
            P: tm.pants,
            p: tm.pantsShade,
            B: C.shoe,
          });
          sx[k] = x;
          sy[k] = y;
          k++;
        }
  const extraY = (rowsN - 1) * SPRITE_H;
  paint(ctx, BALL, 0, extraY, { b: C.ball, w: C.lace });
  paint(ctx, SHADOW, 6, extraY, { d: C.shadow });
  paint(ctx, POLE, 20, extraY, { A: C.amber, K: C.ink });
  return {
    canvas,
    sx,
    sy,
    ballX: 0,
    ballY: extraY,
    shadowX: 6,
    shadowY: extraY,
    poleX: 20,
    poleY: extraY,
    index: (team, skin, up, frame) => ((team * SKIN.length + (skin % SKIN.length)) * 2 + (up ? 0 : 1)) * FRAMES.length + (frameIndex.get(frame) ?? 0),
  };
}

/* ------------------------------------------------------------ field strip */
export const STRIP_W = 216;
export const STRIP_H = 120 * PX_PER_YD;
/** Left edge of the field of play inside the strip. */
export const FIELD_X0 = (STRIP_W - 28 * PX_PER_YD) / 2;
/** Strip y (px) of field y (yd): 110 at the top, −10 at the bottom. */
export const stripY = (y: number) => Math.round((110 - y) * PX_PER_YD);

/** Paints the whole field once per game: turf bands, chalk, numbers, end zones, sidelines. */
export function buildField(rivalId: string): HTMLCanvasElement {
  const canvas = makeCanvas(STRIP_W, STRIP_H);
  const g = canvas.getContext("2d")!;
  const X0 = FIELD_X0,
    W = 28 * PX_PER_YD;
  // Sideline grass, then the dithered crowd band along both edges.
  g.fillStyle = C.sideline;
  g.fillRect(0, 0, STRIP_W, STRIP_H);
  for (let y = 0; y < STRIP_H; y++)
    for (let x = 0; x < 8; x++) {
      const v = (x * 7 + y * 3 + ((y >> 1) & 3)) % 5;
      g.fillStyle = v === 0 ? C.crowdC : v < 3 ? C.crowdA : C.crowdB;
      g.fillRect(x, y, 1, 1);
      g.fillRect(STRIP_W - 1 - x, y, 1, 1);
    }
  // Turf: 5-yard mowing bands.
  for (let yd = -10; yd < 110; yd += 5) {
    g.fillStyle = Math.floor((yd + 10) / 5) % 2 ? C.turfA : C.turfB;
    g.fillRect(X0, stripY(yd + 5), W, 5 * PX_PER_YD);
  }
  // End zones in team colour with a wordmark.
  const home = TEAMS.lanterns,
    away = TEAMS[rivalId] ?? TEAMS.gulls;
  for (const [team, y0] of [
    [home, -10],
    [away, 100],
  ] as const) {
    const top = stripY(y0 + 10);
    g.fillStyle = team.jerseyShade;
    g.fillRect(X0, top, W, 10 * PX_PER_YD);
    // Diagonal pinstripes.
    g.fillStyle = team.jersey;
    for (let y = 0; y < 10 * PX_PER_YD; y++) for (let x = (y % 6) - 6; x < W; x += 6) if (x >= 0) g.fillRect(X0 + x, top + y, 2, 1);
    const word = team.word;
    const scale = bigWidth(word, 2) <= W - 8 ? 2 : 1;
    drawBig(g, word, X0 + Math.round((W - bigWidth(word, scale)) / 2), top + Math.round((10 * PX_PER_YD - 7 * scale) / 2), C.chalk, scale);
  }
  // Chalk: sidelines, end lines, goal lines, yard lines every 5, hashes every yard.
  g.fillStyle = C.chalk;
  g.fillRect(X0 - 1, 0, 1, STRIP_H);
  g.fillRect(X0 + W, 0, 1, STRIP_H);
  for (let yd = 0; yd <= 100; yd += 5) g.fillRect(X0, stripY(yd), W, 1);
  g.fillRect(X0, stripY(-10), W, 1);
  g.fillRect(X0, stripY(110), W, 1);
  g.fillStyle = C.chalkDim;
  for (let yd = 1; yd < 100; yd++) {
    if (yd % 5 === 0) continue;
    const y = stripY(yd);
    g.fillRect(X0, y, 2, 1);
    g.fillRect(X0 + W - 2, y, 2, 1);
    g.fillRect(X0 + Math.round(W * 0.38), y, 2, 1);
    g.fillRect(X0 + Math.round(W * 0.62) - 2, y, 2, 1);
  }
  // Yard numbers every 10 (to midfield and back), both sides.
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    const y = stripY(yd) - 2;
    drawMicro(g, label, X0 + 8, y, C.chalk);
    drawMicro(g, label, X0 + W - 8 - label.length * 4 + 1, y, C.chalk);
  }
  // Goal posts at both end lines: a ¾-view fork, drawn as bars.
  for (const yd of [-10, 110]) {
    const y = stripY(yd);
    const cx = X0 + W / 2;
    g.fillStyle = C.ink;
    g.fillRect(cx - 9, y - 1, 19, 3);
    g.fillStyle = C.post;
    g.fillRect(cx - 9, y, 19, 1);
    g.fillRect(cx - 9, y - (yd > 0 ? 8 : 0), 1, 8);
    g.fillRect(cx + 9, y - (yd > 0 ? 8 : 0), 1, 8);
    g.fillRect(cx, y + (yd > 0 ? 0 : -2), 1, 3);
  }
  // Benches on both sidelines around midfield.
  for (const x of [9, STRIP_W - 13]) {
    g.fillStyle = C.ink;
    g.fillRect(x, stripY(62), 4, 24 * PX_PER_YD / 2);
    g.fillStyle = C.bench;
    g.fillRect(x + 1, stripY(62) + 1, 2, 24 * PX_PER_YD / 2 - 2);
  }
  return canvas;
}
