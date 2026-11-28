/**
 * Pure layout and scroll maths for the pixel field: integer scale per
 * device pixel, and the camera's y target. Unit-tested (tests/football/layout).
 */
export const PX_PER_YD = 6;
export const MAX_LW = 216;
export const MAX_LH = 400;
export const MIN_W = 180;
export const MIN_H = 240;

export type Layout = {
  /** Device pixels per logical pixel. */
  k: number;
  /** Logical (backing store) size. */
  LW: number;
  LH: number;
  /** CSS size and position of the canvas, rounded to device pixels. */
  cssW: number;
  cssH: number;
  left: number;
  top: number;
  dpr: number;
};

/** Integer-scale layout for a viewport of cssW × cssH at device-pixel ratio dpr. */
export function layoutFor(cssW: number, cssH: number, dpr: number): Layout {
  const Wd = Math.floor(cssW * dpr),
    Hd = Math.floor(cssH * dpr);
  const k = Math.max(1, Math.min(Math.floor(Wd / MIN_W), Math.floor(Hd / MIN_H)));
  const LW = Math.max(1, Math.min(MAX_LW, Math.floor(Wd / k)));
  const LH = Math.max(1, Math.min(MAX_LH, Math.floor(Hd / k)));
  const left = Math.floor((Wd - LW * k) / 2) / dpr,
    top = Math.floor((Hd - LH * k) / 2) / dpr;
  return { k, LW, LH, cssW: (LW * k) / dpr, cssH: (LH * k) / dpr, left, top, dpr };
}

/** Screen y (logical px from the top) of field y (yd) with the camera at camY (field yd at the frame's bottom). */
export const screenY = (y: number, camY: number, LH: number) => LH - Math.round((y - camY) * PX_PER_YD);
/** Screen x of field x (yd), centred horizontally in a frame LW wide. */
export const screenX = (x: number, LW: number) => Math.round(LW / 2 + (x - 14) * PX_PER_YD);
/** Field coordinates from logical px. */
export const fieldX = (sx: number, LW: number) => (sx - LW / 2) / PX_PER_YD + 14;
export const fieldY = (sy: number, camY: number, LH: number) => camY + (LH - sy) / PX_PER_YD;

/** The camera's bottom edge (field yd) that puts field y `focus` at fraction `at` from the bottom. */
export function camFor(focus: number, at: number, LH: number): number {
  const visible = LH / PX_PER_YD;
  const cam = focus - visible * at;
  return Math.max(-10 - 1, Math.min(110 + 1 - visible, cam));
}

/** Critically damped follow toward `target` (ω rad/s); the caller snaps the result to whole pixels. */
export function follow(cam: number, vel: { v: number }, target: number, dt: number, omega = 7): number {
  const acc = -2 * omega * vel.v - omega * omega * (cam - target);
  vel.v += acc * dt;
  return cam + vel.v * dt;
}
