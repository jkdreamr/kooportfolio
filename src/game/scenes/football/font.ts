/**
 * Our dot-matrix fonts: a 5×7 bulb face (digits, A–Z, & : · - ' and space)
 * and a 3×5 micro face (digits) for yard numbers and badges. Rows are
 * bitmasks, top row first, bit 4 (or 2) = left column.
 */
const G5: Record<string, readonly number[]> = {
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 2, 4, 8, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [28, 18, 17, 17, 17, 18, 28],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 17, 25, 21, 19, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 17, 10, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "&": [12, 18, 20, 8, 21, 18, 13],
  ":": [0, 12, 12, 0, 12, 12, 0],
  "·": [0, 0, 0, 12, 12, 0, 0],
  "-": [0, 0, 0, 31, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0],
  " ": [0, 0, 0, 0, 0, 0, 0],
  "!": [4, 4, 4, 4, 4, 0, 4],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ">": [16, 8, 4, 2, 4, 8, 16],
  "<": [1, 2, 4, 8, 4, 2, 1],
};
const G3: Record<string, readonly number[]> = {
  "0": [2, 5, 5, 5, 2],
  "1": [2, 6, 2, 2, 7],
  "2": [7, 1, 7, 4, 7],
  "3": [7, 1, 3, 1, 7],
  "4": [5, 5, 7, 1, 1],
  "5": [7, 4, 7, 1, 7],
  "6": [7, 4, 7, 5, 7],
  "7": [7, 1, 1, 2, 2],
  "8": [7, 5, 7, 5, 7],
  "9": [7, 5, 7, 1, 7],
};

export const BIG_W = 6; // 5 + 1 spacing
export const BIG_H = 7;
export const MICRO_W = 4;
export const MICRO_H = 5;

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Pixel width of `text` in the 5×7 face at `scale`. */
export const bigWidth = (text: string, scale = 1) => Math.max(0, text.length * BIG_W - 1) * scale;

/**
 * Paints `text` in the 5×7 face. With `off`, unlit dots are painted too
 * (the bulb board look).
 */
export function drawBig(ctx: Ctx, text: string, x: number, y: number, on: string, scale = 1, off?: string) {
  for (let i = 0; i < text.length; i++) {
    const g = G5[text[i]] ?? G5[" "];
    const gx = x + i * BIG_W * scale;
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < 5; c++) {
        const lit = (g[r] >> (4 - c)) & 1;
        if (!lit && !off) continue;
        ctx.fillStyle = lit ? on : off!;
        ctx.fillRect(gx + c * scale, y + r * scale, scale, scale);
      }
  }
}
/** Paints digits in the 3×5 face. */
export function drawMicro(ctx: Ctx, text: string, x: number, y: number, colour: string) {
  ctx.fillStyle = colour;
  for (let i = 0; i < text.length; i++) {
    const g = G3[text[i]];
    if (!g) continue;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if ((g[r] >> (2 - c)) & 1) ctx.fillRect(x + i * MICRO_W + c, y + r, 1, 1);
  }
}
