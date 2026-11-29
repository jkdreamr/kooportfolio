/**
 * Pure layout and mapping maths for the landscape pixel frame (PLAN_FOOTBALL2
 * §2): one fixed 320×180 logical frame, integer-scaled per device pixel and
 * letterboxed; on a narrow portrait screen the whole stage turns 90°.
 * Field y (downfield) is screen-right, field x (across) is screen-down.
 * Unit-tested (tests/football/layout, map, camera).
 */
export const LW = 320;
export const LH = 180;
export const PX_PER_YD = 5;
/** Frame rows: the board strip, the far sideline, the field, the near sideline. */
export const BOARD_H = 26;
export const FIELD_TOP = 34;
export const FIELD_H = 28 * PX_PER_YD;
/** Yards visible across the frame. */
export const VIS_YD = LW / PX_PER_YD;
/** Camera range (field y at the frame's left edge). */
export const CAM_MIN = -11;
export const CAM_MAX = 111 - VIS_YD;
/** Pre-snap: the line of scrimmage this far across the frame. */
export const LOS_AT = 0.22;
/** A pillar narrower than this (CSS px) cannot hold the touch buttons: drop a scale step. */
const MIN_PILLAR = 60;

export type Mode = "auto" | "upright";
export type Layout = {
  /** Device pixels per logical pixel. */
  k: number;
  LW: number;
  LH: number;
  /** CSS size of the frame and its position inside the stage. */
  cssW: number;
  cssH: number;
  left: number;
  top: number;
  dpr: number;
  /** The stage (the viewport, or the viewport turned 90°). */
  stageW: number;
  stageH: number;
  /** Viewport CSS size. */
  vw: number;
  vh: number;
  rotated: boolean;
  upright: boolean;
  /** Where the spare room is: top/bottom bars or left/right pillars. */
  bars: "tb" | "lr";
};

const snap = (css: number, dpr: number) => Math.floor(css * dpr) / dpr;

/** Integer-scale layout for a viewport of vw × vh CSS px at device-pixel ratio dpr. */
export function layoutFor(vw: number, vh: number, dpr: number, mode: Mode = "auto"): Layout {
  const portrait = vh > vw && vw < 600;
  const rotated = portrait && mode !== "upright";
  const upright = portrait && mode === "upright";
  const sw = rotated ? vh : vw,
    sh = rotated ? vw : vh;
  const Wd = Math.floor(sw * dpr),
    Hd = Math.floor(sh * dpr);
  let k = Math.max(1, Math.min(Math.floor(Wd / LW), Math.floor(Hd / LH)));
  const pillar = (kk: number) => (Wd - LW * kk) / 2 / dpr;
  const lr = (kk: number) => Wd - LW * kk > Hd - LH * kk;
  // Phones in landscape keep their buttons in the pillars: give up a step if they would not fit.
  if (!upright && lr(k) && pillar(k) < MIN_PILLAR && k > 1 && pillar(k - 1) >= MIN_PILLAR && (Hd - LH * k) / dpr < 2 * MIN_PILLAR) k--;
  const cssW = (LW * k) / dpr,
    cssH = (LH * k) / dpr;
  const left = snap((sw - cssW) / 2, dpr);
  // Upright: the frame sits at the top (below the safe area) with the controls under it.
  const top = upright ? snap(Math.min(56, (sh - cssH) / 2), dpr) : snap((sh - cssH) / 2, dpr);
  return { k, LW, LH, cssW, cssH, left, top, dpr, stageW: sw, stageH: sh, vw, vh, rotated, upright, bars: upright ? "tb" : lr(k) ? "lr" : "tb" };
}

/** Client (viewport) px → stage px: identity, or undo the 90° clockwise turn. */
export function toStage(clientX: number, clientY: number, l: Pick<Layout, "rotated" | "vw">, out: Float64Array): Float64Array {
  if (l.rotated) {
    out[0] = clientY;
    out[1] = l.vw - clientX;
  } else {
    out[0] = clientX;
    out[1] = clientY;
  }
  return out;
}
/** Stage px → client px (the inverse of toStage). */
export function fromStage(sx: number, sy: number, l: Pick<Layout, "rotated" | "vw">, out: Float64Array): Float64Array {
  if (l.rotated) {
    out[0] = l.vw - sy;
    out[1] = sx;
  } else {
    out[0] = sx;
    out[1] = sy;
  }
  return out;
}
/** Client px → logical frame px. */
export function toFrame(clientX: number, clientY: number, l: Layout, out: Float64Array): Float64Array {
  toStage(clientX, clientY, l, out);
  out[0] = ((out[0] - l.left) * LW) / l.cssW;
  out[1] = ((out[1] - l.top) * LH) / l.cssH;
  return out;
}
/** Logical frame px → client px. */
export function frameToClient(fx: number, fy: number, l: Layout, out: Float64Array): Float64Array {
  return fromStage(l.left + (fx * l.cssW) / LW, l.top + (fy * l.cssH) / LH, l, out);
}

/** Screen x (logical px) of field y with the camera's left edge at camY. */
export const screenX = (fieldY: number, camY: number) => Math.round((fieldY - camY) * PX_PER_YD);
/** Screen y of field x. */
export const screenY = (fieldX: number) => FIELD_TOP + Math.round(fieldX * PX_PER_YD);
/** Field y of a screen x; field x of a screen y (pointer mapping, unrounded). */
export const fieldYAt = (sx: number, camY: number) => camY + sx / PX_PER_YD;
export const fieldXAt = (sy: number) => (sy - FIELD_TOP) / PX_PER_YD;

/** The camera's left edge that puts field y `focus` at fraction `at` across the frame. */
export function camFor(focus: number, at: number): number {
  return Math.max(CAM_MIN, Math.min(CAM_MAX, focus - VIS_YD * at));
}

/** The camera never moves more than 2 px per 60 Hz frame (yd/s). */
export const CAM_MAX_SPEED = (2 * 60) / PX_PER_YD;
/** Critically damped follow toward `target` (ω rad/s), speed-capped; the caller snaps the result to whole pixels. */
export function follow(cam: number, vel: { v: number }, target: number, dt: number, omega = 7): number {
  const acc = -2 * omega * vel.v - omega * omega * (cam - target);
  vel.v = Math.max(-CAM_MAX_SPEED, Math.min(CAM_MAX_SPEED, vel.v + acc * dt));
  return cam + vel.v * dt;
}

/** Keys → the rules' screen-relative move: right/left is downfield, down/up is across. */
export function moveFromKeys(up: boolean, down: boolean, left: boolean, right: boolean, out: { moveX: number; moveY: number }) {
  out.moveY = (right ? 1 : 0) - (left ? 1 : 0);
  out.moveX = (down ? 1 : 0) - (up ? 1 : 0);
  return out;
}
