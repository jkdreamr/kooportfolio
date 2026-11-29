/**
 * Builds the sprite atlas (every frame × facing × team × skin) and the
 * side-on field strip once per game, from the palette strings in sprites.ts
 * and the two teams' kits. No image files, no network.
 */
import { kitFor, type Kit, type NflTeam } from "../../core/football";
import { drawBig, bigWidth } from "./font";
import { BALL_FRAMES, CELL, FLAT, FRAMES, SHADOW, spriteRows, type FrameName } from "./sprites";
import { CAM_MIN, FIELD_H, PX_PER_YD } from "./camera";

/** Our fixed palette. */
export const C = {
  ink: "#10283e",
  night: "#0b1622",
  navy: "#14243a",
  chalk: "#f3ead2",
  chalkDim: "#cfd8b9",
  amber: "#f8d45c",
  amberDim: "#3a3220",
  gold: "#b3995d",
  red: "#aa0000",
  turfA: "#3f7a3a",
  turfB: "#4a8842",
  turfDark: "#376b33",
  sideline: "#2f5a2b",
  losBlue: "#7fc1ff",
  shadow: "#22401f",
  ball: "#7a4227",
  ballDark: "#552c18",
  lace: "#f3ead2",
  face: "#9aa4aa",
  shoe: "#1b1f27",
  post: "#f8d45c",
  /** Throw aids: let go now / perfect, and too long / covered. */
  go: "#8fe36a",
  stop: "#ff6a5a",
};

/** Skin tones, assigned by slot so a roster is not one tone. */
const SKIN = ["#e0b48c", "#b97f57", "#8a5a3b", "#f0c9a2", "#a06a48"];

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function paint(ctx: CanvasRenderingContext2D, rows: readonly string[], x: number, y: number, colours: Record<string, string>, mirror = false) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      ctx.fillStyle = colours[ch] ?? C.ink;
      ctx.fillRect(x + (mirror ? row.length - 1 - c : c), y + r, 1, 1);
    }
  }
}

export type Atlas = {
  canvas: HTMLCanvasElement;
  /** Source x/y of sprite index. */
  sx: Int16Array;
  sy: Int16Array;
  ballX: number;
  ballY: number;
  shadowX: number;
  shadowY: number;
  kits: [Kit, Kit];
  /** Sprite index of (team 0/1, skin slot, facing right?, frame). */
  index: (team: number, skin: number, right: boolean, frame: FrameName) => number;
};

const ROW = 34; // cells per atlas row
const frameIndex = new Map(FRAMES.map((f, i) => [f, i]));

/** Teams packed into the atlas: 0 = the 49ers, 1 = the opponent. */
export function buildAtlas(teams: readonly [NflTeam, NflTeam]): Atlas {
  const kits: [Kit, Kit] = [kitFor(teams[0]), kitFor(teams[1])];
  const n = 2 * SKIN.length * 2 * FRAMES.length;
  const rowsN = Math.ceil(n / ROW) + 1;
  const canvas = makeCanvas(ROW * CELL, rowsN * CELL);
  const ctx = canvas.getContext("2d")!;
  const sx = new Int16Array(n),
    sy = new Int16Array(n);
  const rows = SKIN.map((_, s) => FRAMES.map((f) => spriteRows(f, s)));
  let k = 0;
  for (let t = 0; t < 2; t++)
    for (let s = 0; s < SKIN.length; s++)
      for (let f = 0; f < 2; f++)
        for (let fi = 0; fi < FRAMES.length; fi++) {
          const kit = kits[t];
          const x = (k % ROW) * CELL,
            y = Math.floor(k / ROW) * CELL;
          const flat = FLAT.has(FRAMES[fi]);
          const w = flat ? CELL : 16;
          paint(
            ctx,
            rows[s][fi],
            x + ((CELL - w) >> 1),
            y,
            {
              K: C.ink,
              H: kit.helmet,
              h: kit.helmetShade,
              T: kit.stripe,
              F: C.face,
              S: SKIN[s],
              J: kit.jersey,
              j: kit.jerseyShade,
              W: kit.number,
              P: kit.pants,
              p: kit.pantsShade,
              B: C.shoe,
            },
            f === 1,
          );
          sx[k] = x;
          sy[k] = y;
          k++;
        }
  const extraY = (rowsN - 1) * CELL;
  BALL_FRAMES.forEach((b, i) => paint(ctx, b, i * 6, extraY, { b: C.ball, w: C.lace }));
  paint(ctx, SHADOW, 26, extraY, { d: C.shadow });
  return {
    canvas,
    sx,
    sy,
    ballX: 0,
    ballY: extraY,
    shadowX: 26,
    shadowY: extraY,
    kits,
    index: (team, skin, right, frame) => ((team * SKIN.length + (skin % SKIN.length)) * 2 + (right ? 0 : 1)) * FRAMES.length + (frameIndex.get(frame) ?? 0),
  };
}

/* ------------------------------------------------------------ field strip */
/** The strip spans field y CAM_MIN … 111 (122 yd) and the field's 28 yd plus both sidelines. */
export const STRIP_X0_YD = CAM_MIN;
export const STRIP_W = (111 - CAM_MIN) * PX_PER_YD;
/** Strip rows: far sideline (8), field (140), near sideline (6). */
export const FAR_H = 8;
export const NEAR_H = 6;
export const STRIP_H = FAR_H + FIELD_H + NEAR_H;
/** Strip x of field y. */
export const stripX = (y: number) => Math.round((y - STRIP_X0_YD) * PX_PER_YD);

/** Paints `text` turned 90° (reading bottom to top) centred on (cx, cy). */
function vertical(g: CanvasRenderingContext2D, text: string, cx: number, cy: number, colour: string, scale: number, shadow?: string) {
  const w = bigWidth(text, scale),
    h = 7 * scale;
  const tmp = makeCanvas(w + 1, h + 1);
  const t = tmp.getContext("2d")!;
  if (shadow) drawBig(t, text, 1, 1, shadow, scale);
  drawBig(t, text, 0, 0, colour, scale);
  g.save();
  g.translate(Math.round(cx - h / 2), Math.round(cy + w / 2));
  g.rotate(-Math.PI / 2);
  g.drawImage(tmp, 0, 0);
  g.restore();
}

/** The end zone word: the team name at 2× when it fits, else smaller. */
const zoneWord = (t: NflTeam) => t.name.toUpperCase();

/** Paints the whole field once per game: turf bands, chalk, numbers, end zones, goalposts, sidelines. */
export function buildField(teams: readonly [NflTeam, NflTeam]): HTMLCanvasElement {
  const canvas = makeCanvas(STRIP_W, STRIP_H);
  const g = canvas.getContext("2d")!;
  const top = FAR_H,
    H = FIELD_H;
  const kits = [kitFor(teams[0]), kitFor(teams[1])];
  // Sidelines: dark grass, a bench strip far side, a chalk border near side.
  g.fillStyle = C.sideline;
  g.fillRect(0, 0, STRIP_W, STRIP_H);
  g.fillStyle = C.turfDark;
  for (let x = 0; x < STRIP_W; x += 2) g.fillRect(x + ((x >> 1) & 1), (x * 7) % FAR_H, 1, 1);
  // Turf: 5-yard mowing bands with a light grain.
  for (let yd = -10; yd < 110; yd += 5) {
    const x0 = stripX(yd);
    const band = Math.floor((yd + 10) / 5) % 2;
    g.fillStyle = band ? C.turfA : C.turfB;
    g.fillRect(x0, top, 5 * PX_PER_YD, H);
    g.fillStyle = band ? "#43803d" : "#447f3d";
    for (let y = 0; y < H; y += 3) for (let x = (y * 5) % 7; x < 5 * PX_PER_YD; x += 7) g.fillRect(x0 + x, top + y, 1, 1);
  }
  // End zones in team colour, the team name in our font across them.
  for (const [i, y0] of [
    [0, -10],
    [1, 100],
  ] as const) {
    const x0 = stripX(y0),
      w = 10 * PX_PER_YD;
    const team = teams[i],
      kit = kits[i];
    const base = team.primary;
    g.fillStyle = base;
    g.fillRect(x0, top, w, H);
    // A darker diagonal weave.
    g.fillStyle = kit.white ? kit.helmetShade : kit.jerseyShade;
    for (let y = 0; y < H; y++) for (let x = (y % 8) - 8; x < w; x += 8) if (x >= 0) g.fillRect(x0 + x, top + y, 1, 1);
    const word = zoneWord(team);
    const scale = bigWidth(word, 2) <= H - 12 ? 2 : 1;
    const trim = team.id === "sf" ? C.gold : team.trim;
    vertical(g, word, x0 + w / 2 + (i === 0 ? 0 : 0), top + H / 2, trim, scale, C.night);
  }
  // Chalk: sidelines, end lines, goal lines, yard lines every 5, hashes every yard.
  g.fillStyle = C.chalk;
  g.fillRect(stripX(-10), top - 1, stripX(110) - stripX(-10) + 1, 1);
  g.fillRect(stripX(-10), top + H, stripX(110) - stripX(-10) + 1, 1);
  for (let yd = 0; yd <= 100; yd += 5) g.fillRect(stripX(yd), top, 1, H);
  g.fillRect(stripX(0) - 1, top, 1, H);
  g.fillRect(stripX(100) + 1, top, 1, H);
  g.fillRect(stripX(-10), top, 1, H);
  g.fillRect(stripX(110), top, 1, H);
  g.fillStyle = C.chalkDim;
  for (let yd = 1; yd < 100; yd++) {
    if (yd % 5 === 0) continue;
    const x = stripX(yd);
    g.fillRect(x, top + 1, 1, 2);
    g.fillRect(x, top + H - 3, 1, 2);
    g.fillRect(x, top + Math.round(H * 0.38) - 1, 1, 2);
    g.fillRect(x, top + Math.round(H * 0.62) - 1, 1, 2);
  }
  // Yard numbers every 10 near both sidelines, 2× in our font, with a goal-side arrow.
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    const w = bigWidth(label, 2);
    const x = stripX(yd) - Math.round(w / 2);
    for (const y of [top + 8, top + H - 22]) {
      drawBig(g, label, x, y, "#d4dcc0", 2);
      if (yd !== 50) {
        // A small arrow pointing at the nearer goal.
        const ax = yd < 50 ? x - 4 : x + w + 2;
        const dir = yd < 50 ? -1 : 1;
        for (let k = 0; k < 3; k++) g.fillRect(ax + (dir < 0 ? k : 2 - k), y + 7 - k, 1, 1 + 2 * k);
      }
    }
  }
  // Goalposts at both end lines, side-on: a padded base, the gooseneck, the bar and one upright.
  for (const yd of [-10, 110]) {
    const x = stripX(yd);
    const base = top + Math.round(H / 2);
    const dir = yd < 0 ? 1 : -1;
    g.fillStyle = C.ink;
    g.fillRect(x - 2, base - 6, 5, 8);
    g.fillStyle = "#c8c8c8";
    g.fillRect(x - 1, base - 5, 3, 6);
    g.fillStyle = C.post;
    g.fillRect(x, base - 26, 1, 21);
    g.fillRect(x, base - 26, 4 * dir || 1, 1);
    g.fillRect(x + 4 * dir, base - 52, 1, 27);
    g.fillRect(x + 4 * dir - 1, base - 26, 3, 1);
    g.fillStyle = "#c79a2e";
    g.fillRect(x + 4 * dir + (dir > 0 ? 1 : -1), base - 50, 1, 25);
  }
  // Near sideline: the chalk border and a dashed coaching box line.
  g.fillStyle = C.chalk;
  for (let x = stripX(-10); x < stripX(110); x += 6) g.fillRect(x, top + H + 3, 3, 1);
  return canvas;
}

/** The far-side crowd band over the top of the far sideline: two frames, wide enough for 0.6× parallax. */
export const CROWD_H = 6;
export const CROWD_W = Math.ceil(STRIP_W * 0.6) + 320;
export function buildCrowd(home: NflTeam): HTMLCanvasElement {
  const canvas = makeCanvas(CROWD_W, CROWD_H * 2);
  const g = canvas.getContext("2d")!;
  const tones = [home.primary, C.gold, C.chalk, "#3a4a5e", home.primary, "#c47a5a", "#7d5236", C.gold];
  for (let f = 0; f < 2; f++) {
    const y0 = f * CROWD_H;
    g.fillStyle = C.night;
    g.fillRect(0, y0, CROWD_W, CROWD_H);
    // Two rows of heads and shoulders, a seeded jumble; frame 1 is everyone up.
    let seed = 0x5f3759df;
    const rnd = () => {
      seed = (Math.imul(seed ^ (seed >>> 13), 0x5bd1e995) + 0x6d2b79f5) >>> 0;
      return seed / 4294967296;
    };
    for (let row = 0; row < 2; row++)
      for (let x = row; x < CROWD_W; x += 2) {
        const c = tones[Math.floor(rnd() * tones.length)];
        const up = f === 1 && rnd() < 0.7 ? 1 : 0;
        const y = y0 + 1 + row * 2 - up;
        g.fillStyle = c;
        g.fillRect(x, y + 1, 2, Math.min(3, y0 + CROWD_H - y - 1));
        g.fillStyle = SKIN[Math.floor(rnd() * SKIN.length)];
        g.fillRect(x, y, 1, 1);
      }
  }
  return canvas;
}
