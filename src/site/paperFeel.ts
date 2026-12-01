/**
 * The page is a sheet of paper, and paper keeps what a hand does to it. A
 * press crumples it a little where the finger lands: a handful of folds
 * running out from the spot, the facets between them shaded by a light from
 * the upper left. A drag bunches the sheet ahead of the finger: ripples
 * lying across its path, each with its shadow behind it. Let go and the
 * paper relaxes: the facets flatten in a second or two, the fold lines
 * linger a while longer, then the sheet is clean again. Where a fold runs
 * through type the ink cracks along it. And the corner nearest the pointer
 * lifts off the desk a little, showing the back of the sheet.
 *
 * One canvas over the page (it only ever darkens: the paper is white), drawn
 * only while something is relaxing. Its own chunk, fetched on the visitor's
 * first input; the "o" answers for itself (src/stage/peephole).
 * Reduced motion: the folds appear and fade in place, with no spring.
 */

import { rasterizePage } from "../stage/peephole/raster";
import { peephole } from "../stage/peephole/controller";
import { buildSeam, seamOffset, type Seam } from "../stage/peephole/tear";
import { peelSheet, readySheet, type Sheet, type SheetRect } from "./paperTurn";

/** The page's grain tile, for the back of a turning sheet. */
let grain: HTMLImageElement | null = null;

/** A picture of the page as the window shows it (the tear's rasteriser).
 * A turning sheet is cut from it, and wrinkles bend the type with it. */
type Shot = { key: string; page: HTMLCanvasElement; dpr: number; scroll: number };
let shot: Shot | null = null;
const shotKey = () => `${scrollY}|${innerWidth}x${innerHeight}`;
function shoot(root: HTMLElement) {
  const key = shotKey();
  if (shot?.key !== key) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    shot = { key, page: rasterizePage(root, null, dpr).canvas, dpr, scroll: scrollY };
  }
  return shot;
}
/** The page changed under the picture (a turn, a label): take it again. */
export function forget() {
  shot = null;
  ready = null;
}
/** ...and have it again by the next idle moment (after a page turn). */
export function retake(root: HTMLElement) {
  setTimeout(() => whenIdle(() => shoot(root)), 900);
}
function whenIdle(fn: () => void) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(fn, { timeout: 250 });
  else setTimeout(fn, 30);
}

let ready: { key: string; sheet: Sheet } | null = null;
const keyOf = (rect: SheetRect) => `${shotKey()}|${rect.top}`;
function build(root: HTMLElement, rect: SheetRect) {
  const { page, dpr } = shoot(root);
  const front = document.createElement("canvas");
  front.width = Math.round(rect.width * dpr);
  front.height = Math.round(rect.height * dpr);
  const x = front.getContext("2d");
  if (!x || !front.width || !front.height) return null;
  x.drawImage(page, -Math.round(rect.left * dpr), -Math.round(rect.top * dpr));
  return readySheet({ front, rect, grain: grain?.complete && grain.naturalWidth ? grain : null });
}

/** A link is about to be used (hover, touch, focus): in the next idle
 * moment, make the turn ready (picture, back, canvases, a first frame), so
 * the press itself only has to start it. */
export function prepare(root: HTMLElement, rect: SheetRect) {
  if (ready?.key === keyOf(rect)) return;
  whenIdle(() => {
    const key = keyOf(rect);
    if (ready?.key === key) return;
    const sheet = build(root, rect);
    ready = sheet && { key, sheet };
  });
}

/**
 * Turn the page: lay the sheet showing in `rect` over the page and peel it
 * away (paperTurn.ts). The caller swaps the page underneath as soon as this
 * returns. Null if the picture cannot be taken.
 */
export function peel(root: HTMLElement, rect: SheetRect, onFrame?: (ms: number) => void) {
  const sheet = ready?.key === keyOf(rect) ? ready.sheet : build(root, rect);
  forget();
  if (!sheet) return null;
  // QA: `window.__turnScrub` takes over the clock to capture single frames.
  const scrub = (window as { __turnScrub?: (set: (t: number) => void) => void }).__turnScrub;
  return peelSheet(sheet, root, { onFrame, scrub });
}

/**
 * The tear throws off loose fibres: small flecks of paper leave the seam as
 * it opens, drift a little way with a slow turn, and are gone in a second.
 * White on white they barely show; over the world in the gap, and by their
 * own small shadows, they do.
 */
export function flecks(seam: Seam, rand: () => number = Math.random) {
  const c = document.createElement("canvas");
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(innerWidth * dpr);
  c.height = Math.round(innerHeight * dpr);
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none";
  const x = c.getContext("2d");
  if (!x) return;
  const reach = Math.max(-seam.sMin, seam.sMax);
  const bits = Array.from({ length: 34 }, () => {
    const s = seam.sMin + (seam.sMax - seam.sMin) * rand();
    const side = rand() < 0.5 ? -1 : 1;
    const out = side * (30 + 110 * rand());
    const along = (rand() - 0.5) * 60;
    return {
      at: (Math.abs(s) / reach) * 0.42,
      x: seam.origin.x + seam.dir.x * s + seam.normal.x * side * 4,
      y: seam.origin.y + seam.dir.y * s + seam.normal.y * side * 4,
      vx: seam.normal.x * out + seam.dir.x * along,
      vy: seam.normal.y * out + seam.dir.y * along - 20,
      spin: (rand() - 0.5) * 9,
      a: rand() * 6.28,
      w: 1.5 + 4.5 * rand() * rand(),
      h: 0.8 + 1.6 * rand(),
      life: 0.7 + 0.8 * rand(),
    };
  });
  document.body.appendChild(c);
  const t0 = performance.now();
  const frame = (now: number) => {
    const t = (now - t0) / 1000;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, innerWidth, innerHeight);
    let alive = false;
    for (const b of bits) {
      const age = t - b.at;
      if (age < 0) {
        alive = true;
        continue;
      }
      if (age > b.life) continue;
      alive = true;
      // Air takes the speed off; a fleck falls slowly.
      const k = (1 - Math.exp(-3.2 * age)) / 3.2;
      const px = b.x + b.vx * k;
      const py = b.y + b.vy * k + 55 * age * age;
      const fade = Math.min(1, (b.life - age) / 0.35);
      for (const [dx, dy, style] of [
        [1.5, 2.5, `rgba(${INK},${(0.22 * fade).toFixed(3)})`],
        [0, 0, `rgba(253,252,248,${fade.toFixed(3)})`],
      ] as const) {
        x.save();
        x.translate(px + dx, py + dy);
        x.rotate(b.a + b.spin * age);
        x.fillStyle = style;
        x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        x.restore();
      }
    }
    if (alive) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Seconds: the crack runs from the "o" to the edges; then, once the world
 * is there, the halves leave. */
const CRACK = 0.24;
const LEAVE = 0.6;

/**
 * The tear when the world is not up yet (controller.ts `startFlat`): it has
 * to answer the press now, so it is done here, flat, from the picture of the
 * page. A crack runs out from the "o" along a ragged seam, opening onto the
 * sky; the two halves ease apart, slowly, for as long as the world takes
 * (nothing else is shown: no loading screen); the moment it is `ready` the
 * controller is told to `enter` and the halves slide off the screen with
 * their shadows, the world coming up in the gap. The first frame is drawn
 * before this returns.
 */
export function flatTear(
  root: HTMLElement,
  at: { x: number; y: number },
  angle: number,
  hooks: { ready: () => boolean; enter: () => void },
) {
  const pic = shoot(root);
  const W = innerWidth;
  const H = innerHeight;
  const dpr = Math.min(pic.dpr, Math.sqrt(1_800_000 / (W * H)));
  const make = () => {
    const c = document.createElement("canvas");
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    return c;
  };
  const view = make();
  const ctx = view.getContext("2d");
  if (!ctx) return false;
  view.setAttribute("aria-hidden", "true");
  // Over the world's loading mark (z 4), which shows through the gap.
  view.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none";
  const seam = buildSeam({
    origin: at,
    dir: { x: Math.cos(angle), y: Math.sin(angle) },
    width: W,
    height: H,
    rim: 10,
    seed: (Math.random() * 1e9) | 0,
    amplitude: Math.max(7, Math.min(16, Math.min(W, H) * 0.016)),
  });
  const { origin: o, dir: d, normal: n } = seam;
  /** The seam from s = a to b, pushed `off` px along its normal. */
  const trace = (x: CanvasRenderingContext2D, a: number, b: number, off: (s: number) => number, move: boolean) => {
    const steps = Math.max(2, Math.ceil(Math.abs(b - a) / 5));
    for (let i = 0; i <= steps; i++) {
      const sv = a + ((b - a) * i) / steps;
      const t = seamOffset(seam, sv) + off(sv);
      const px = o.x + d.x * sv + n.x * t;
      const py = o.y + d.y * sv + n.y * t;
      if (i === 0 && move) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
  };
  /** One half of the page on its own canvas, its torn edge fibrous. */
  const half = (side: 1 | -1) => {
    const c = make();
    const x = c.getContext("2d")!;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.beginPath();
    trace(x, seam.sMin, seam.sMax, () => 0, true);
    const far = 3 * (W + H);
    // ...and everything on this side of it, out past the window's corners.
    x.lineTo(o.x + d.x * far, o.y + d.y * far);
    x.lineTo(o.x + d.x * far + n.x * side * far, o.y + d.y * far + n.y * side * far);
    x.lineTo(o.x - d.x * far + n.x * side * far, o.y - d.y * far + n.y * side * far);
    x.lineTo(o.x - d.x * far, o.y - d.y * far);
    x.closePath();
    x.save();
    x.clip();
    x.drawImage(pic.page, 0, 0, W, H);
    x.restore();
    // The torn face: a pale, slightly ragged lip, and the dark behind it.
    x.lineJoin = "round";
    x.beginPath();
    trace(x, seam.sMin, seam.sMax, (sv) => side * (1.2 + 0.9 * Math.sin(sv * 1.7)), true);
    x.strokeStyle = "rgba(253,252,248,0.95)";
    x.lineWidth = 2.6;
    x.stroke();
    x.beginPath();
    trace(x, seam.sMin, seam.sMax, () => side * 3.6, true);
    x.strokeStyle = `rgba(${INK},0.1)`;
    x.lineWidth = 1.6;
    x.stroke();
    return c;
  };
  let halves: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  const reachA = -seam.sMin;
  const reachB = seam.sMax;
  // Behind the paper: the world's sky, not a blank. The horizon colour for
  // this hour (--sky, set before first paint) deepening to blue overhead,
  // with a few soft clouds; painted small, once, and stretched. It fades
  // out as the real world comes up (drawHalves).
  const sky = document.createElement("canvas");
  sky.width = 96;
  sky.height = 96;
  const sx = sky.getContext("2d");
  if (sx) {
    const low = getComputedStyle(document.documentElement).getPropertyValue("--sky").trim() || "#dce5c7";
    // The horizon colour as numbers (whatever notation --sky is in).
    sx.fillStyle = low;
    sx.fillRect(0, 0, 1, 1);
    const [r, gr, b] = sx.getImageData(0, 0, 1, 1).data;
    const toward = (k: number, tr: number, tg: number, tb: number) =>
      `rgb(${Math.round(r * k + tr * (1 - k))},${Math.round(gr * k + tg * (1 - k))},${Math.round(b * k + tb * (1 - k))})`;
    const g = sx.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, toward(0.3, 63, 111, 184));
    g.addColorStop(0.55, toward(0.62, 126, 163, 216));
    g.addColorStop(1, low);
    sx.fillStyle = g;
    sx.fillRect(0, 0, 96, 96);
    for (const [cx, cy, rx, ry, a] of [
      [22, 30, 20, 5, 0.5],
      [64, 20, 26, 6, 0.4],
      [78, 46, 18, 4, 0.34],
      [36, 54, 22, 4, 0.28],
    ]) {
      const c = sx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      c.addColorStop(0, `rgba(255,255,255,${a})`);
      c.addColorStop(1, "rgba(255,255,255,0)");
      sx.save();
      sx.translate(0, cy);
      sx.scale(1, ry / rx);
      sx.translate(0, -cy);
      sx.fillStyle = c;
      sx.fillRect(cx - rx, cy - rx, 2 * rx, 2 * rx);
      sx.restore();
    }
  }
  const paintSky = (alpha: number) => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sky, 0, 0, W, H);
    ctx.globalAlpha = 1;
  };
  /** The crack at progress f (0..1): the page whole, a lens cut along the seam. */
  const drawCrack = (f0: number) => {
    const f = 1 - (1 - Math.min(1, f0)) ** 2.4;
    const a = -(seam.rim + (reachA - seam.rim) * f);
    const b = seam.rim + (reachB - seam.rim) * Math.max(0, f * 1.08 - 0.08);
    const wide = (sv: number) => (2 + 6 * f) * Math.sqrt(Math.max(0, 1 - Math.abs(sv) / (sv < 0 ? -a : b)));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(pic.page, 0, 0, W, H);
    ctx.beginPath();
    trace(ctx, a, b, wide, true);
    trace(ctx, b, a, (sv) => -wide(sv), false);
    ctx.closePath();
    // The sky shows in the lens: painted under the page, through the cut.
    ctx.save();
    ctx.clip();
    paintSky(1);
    ctx.restore();
    ctx.strokeStyle = "rgba(253,252,248,0.9)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  /** The halves apart by v (0 = just torn, 1 = off the screen), over the
   * painted sky at `skyA` (it gives way to the world as the halves leave). */
  const drawHalves = (v: number, skyA = 1) => {
    if (!halves) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    paintSky(skyA);
    const far = 8 + v * (Math.hypot(W, H) * 0.62);
    ctx.shadowColor = `rgba(${INK},0.38)`;
    ctx.shadowBlur = 22 * dpr;
    ctx.shadowOffsetX = 4 * dpr;
    ctx.shadowOffsetY = 8 * dpr;
    for (const side of [1, -1] as const) {
      ctx.save();
      ctx.translate(o.x + n.x * side * far, o.y + n.y * side * far);
      ctx.rotate(side * 0.11 * v);
      ctx.translate(-o.x, -o.y);
      ctx.drawImage(halves[side === 1 ? 0 : 1], 0, 0, W, H);
      ctx.restore();
    }
    ctx.shadowColor = "transparent";
  };
  /** Waiting for the world: the halves creep apart, never far. */
  const creep = (seconds: number) => 0.05 * (1 - Math.exp(-seconds / 1.4));
  drawCrack(0);
  document.body.appendChild(view);
  performance.mark?.("rip-first-draw");
  // QA: `window.__ripScrub` takes over the clock: set(crack 0..1, waited
  // seconds, leave 0..1) draws one frame; leave ≥ 1 ends it.
  const scrub = (window as { __ripScrub?: (set: (crack: number, waited: number, leave: number) => void) => void }).__ripScrub;
  if (scrub) {
    scrub((crack, waited, leave) => {
      halves ??= [half(1), half(-1)];
      if (leave >= 1) return view.remove();
      if (crack < 1) return drawCrack(crack);
      const v0 = creep(waited);
      drawHalves(v0 + (1 - v0) * leave ** 2.1, 1 - leave);
    });
    return true;
  }
  flecks(seam);
  let start = 0;
  let frames = 0;
  let left = -1;
  let v0 = 0;
  const frame = (now: number) => {
    if (!start) {
      start = now;
      performance.mark?.("rip-first-frame");
    }
    const t = (now - start) / 1000;
    // The halves are cut out during the crack, off the first frames.
    if (!halves && ++frames >= 3) halves = [half(1), half(-1)];
    const t0 = performance.now();
    if (t < CRACK || !halves) drawCrack(t / CRACK);
    else if (left < 0) {
      v0 = creep(t - CRACK);
      drawHalves(v0);
      if (hooks.ready()) {
        left = t;
        hooks.enter();
      }
    } else {
      const u = (t - left) / LEAVE;
      if (u >= 1) return view.remove();
      drawHalves(v0 + (1 - v0) * u ** 2.1, 1 - u);
    }
    (window as { __ripCosts?: number[] }).__ripCosts?.push(performance.now() - t0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}

/** Light from the upper left, as on the torn sheet (paperShader.ts). */
const LIGHT = { x: -0.707, y: -0.707 };
const INK = "31,35,33";
/** Seconds: the folds spring in, the facets flatten, the lines linger. */
const IN = 0.12;
const FACETS = 1.9;
const LINES = 7;
const MAX = 28;
/** A drag lays a new crumple every this many CSS px. */
const DRAG_STEP = 36;
/** Off-canvas distance for shadow-only strokes. */
const FAR = 8192;
/** The corner starts to lift with the pointer this close (CSS px), up to
 * this much of each edge. */
const CORNER_REACH = 260;
const CORNER_MAX = 54;

type Fold = { a: number; len: number; kink: number; bend: number };
type Crumple = {
  x: number;
  /** Page (not viewport) y: the folds scroll with the paper. */
  y: number;
  r: number;
  folds: Fold[];
  /** Shade of the facet after each fold, 0..1 (0 = faces the light). */
  shade: number[];
  /** A drag's ripple instead of a fan of folds: a bowed crease from 1 to 2
   * through the control point, its shadow falling toward (bx, by). */
  ripple?: { x1: number; y1: number; x2: number; y2: number; cx: number; cy: number; bx: number; by: number };
  born: number;
  /** Seconds at which the hand let go (Infinity while held). */
  freed: number;
  strength: number;
};

function ease(u: number) {
  const t = u < 0 ? 0 : u > 1 ? 1 : u;
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

/** A ripple across a drag heading `along` (radians) at (x, y): a crease
 * `r` long, bowed the way the finger is going. */
export function ripple(x: number, y: number, r: number, rand: () => number, along: number): Crumple {
  const dx = Math.cos(along);
  const dy = Math.sin(along);
  const skew = (rand() - 0.5) * 0.9;
  const px = Math.cos(along + Math.PI / 2 + skew);
  const py = Math.sin(along + Math.PI / 2 + skew);
  const a = r * (0.35 + rand() * 0.3);
  const b = r - a;
  const bow = r * (0.04 + rand() * 0.12) * (rand() < 0.25 ? -1 : 1);
  return {
    x,
    y,
    r,
    folds: [],
    shade: [],
    ripple: { x1: x - px * a, y1: y - py * a, x2: x + px * b, y2: y + py * b, cx: x + dx * bow, cy: y + dy * bow, bx: -dx, by: -dy },
    born: 0,
    freed: Infinity,
    strength: 0.55 + rand() * 0.45,
  };
}

/** A crumple at (x, y): a fan of folds of uneven length. */
export function crumple(x: number, y: number, r: number, rand: () => number): Crumple {
  const n = 4 + Math.floor(rand() * 3);
  const folds: Fold[] = [];
  const start = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = start + ((i + (rand() - 0.5) * 0.8) / n) * Math.PI * 2;
    folds.push({ a, len: r * (0.35 + 0.65 * rand() ** 1.5), kink: 0.3 + rand() * 0.35, bend: (rand() - 0.5) * 0.6 });
  }
  folds.sort((p, q) => p.a - q.a);
  const shade = folds.map((f, i) => {
    const next = folds[(i + 1) % n];
    const mid = (f.a + next.a + (i === n - 1 ? Math.PI * 2 : 0)) / 2;
    // Facets tilt alternately up and down; the ones turned from the light
    // are in shade.
    const tilt = (i % 2 ? 1 : -1) * (0.6 + rand() * 0.4);
    return Math.max(0, tilt * (Math.cos(mid) * LIGHT.x + Math.sin(mid) * LIGHT.y)) + 0.12 * rand();
  });
  return { x, y, r, folds, shade, born: 0, freed: Infinity, strength: 1 };
}

/** A point on a fold: its kink (part 0.5) or its far end (part 1). Past the
 * kink the fold turns a little. */
function tip(c: Crumple, f: Fold, grow: number, part = 1): { x: number; y: number } {
  const d = f.len * grow * f.kink;
  const kx = c.x + Math.cos(f.a) * d;
  const ky = c.y + Math.sin(f.a) * d;
  if (part < 1) return { x: kx, y: ky };
  const rest = f.len * grow * (1 - f.kink);
  return { x: kx + Math.cos(f.a + f.bend) * rest, y: ky + Math.sin(f.a + f.bend) * rest };
}

/** Paper showing through cracked ink along a fold from 1 to 2. */
function crack(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, k: number) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.3, `rgba(255,255,255,${(0.9 * k).toFixed(3)})`);
  g.addColorStop(0.75, `rgba(255,255,255,${(0.7 * k).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  return g;
}

/**
 * The lifted corner. `corner` is the window corner (x, y) with (sx, sy) the
 * signs pointing back into the page, `s` how far along each edge the fold
 * starts. Under the lifted part: the desk's shade. On top: the back of the
 * sheet, folded over, and the shadow it throws on the page.
 */
export function drawCorner(ctx: CanvasRenderingContext2D, x: number, y: number, sx: number, sy: number, s: number) {
  if (s < 1) return;
  const ax = x + sx * s;
  const bx = x;
  const ay = y;
  const by = y + sy * s;
  // The corner folded over the line A–B lands here.
  const fx = x + sx * s;
  const fy = y + sy * s;
  ctx.save();
  // What the lifted corner uncovers.
  ctx.fillStyle = `rgba(${INK},0.2)`;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(x, y);
  ctx.fill();
  // The flap, with its shadow thrown into the page.
  ctx.shadowColor = `rgba(${INK},0.3)`;
  ctx.shadowBlur = 0.35 * s * ctx.getTransform().a;
  ctx.shadowOffsetX = sx * 0.1 * s * ctx.getTransform().a;
  ctx.shadowOffsetY = sy * 0.1 * s * ctx.getTransform().a;
  const g = ctx.createLinearGradient((ax + bx) / 2, (ay + by) / 2, fx, fy);
  g.addColorStop(0, "#e9eae6");
  g.addColorStop(0.35, "#fbfbfa");
  g.addColorStop(1, "#f1f2ef");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(fx, fy);
  ctx.fill();
  ctx.restore();
}

/** Draw one crumple at time t (seconds). Returns false once it has gone. */
export function drawCrumple(
  ctx: CanvasRenderingContext2D,
  c: Crumple,
  t: number,
  scrollY: number,
  still: boolean,
  /** A picture of the page: with it, the type bends with the folds. */
  pic?: { page: HTMLCanvasElement; dpr: number; scroll: number } | null,
) {
  const age = t - c.born;
  const since = t - c.freed;
  const grow = still ? 1 : 0.55 + 0.45 * ease(age / IN);
  const appear = ease(age / (still ? 0.2 : IN));
  const facets = appear * (since > 0 ? 1 - ease(since / FACETS) : 1) * c.strength;
  const lines = appear * (since > 0 ? 1 - Math.min(1, since / LINES) ** 2 : 1) * c.strength;
  if (lines <= 0.004) return since <= 0;
  ctx.save();
  ctx.translate(0, -scrollY);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // The printed page, cut out round this crumple and laid back displaced.
  const bent = (dx: number, dy: number, turn: number, px: number, py: number) => {
    if (!pic) return;
    const d = pic.dpr;
    const r = c.r + 8;
    ctx.translate(px + dx, py + dy);
    ctx.rotate(turn);
    ctx.translate(-px, -py);
    ctx.drawImage(pic.page, (c.x - r) * d, (c.y - pic.scroll - r) * d, 2 * r * d, 2 * r * d, c.x - r, c.y - r, 2 * r, 2 * r);
  };
  const rp = c.ripple;
  if (rp && pic && facets > 0.03) {
    // Behind the ridge the sheet is pushed up against it: that band of the
    // page, type and all, sits a few px toward the crease.
    const g = 0.55 + 0.45 * grow;
    const x1 = c.x + (rp.x1 - c.x) * g;
    const y1 = c.y + (rp.y1 - c.y) * g;
    const x2 = c.x + (rp.x2 - c.x) * g;
    const y2 = c.y + (rp.y2 - c.y) * g;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(rp.cx, rp.cy, x2, y2);
    ctx.lineTo(x2 + rp.bx * 16, y2 + rp.by * 16);
    ctx.quadraticCurveTo(rp.cx + rp.bx * 16, rp.cy + rp.by * 16, x1 + rp.bx * 16, y1 + rp.by * 16);
    ctx.closePath();
    ctx.clip();
    bent(-rp.bx * 3.2 * facets, -rp.by * 3.2 * facets, 0, c.x, c.y);
    ctx.restore();
  }
  if (rp) {
    const g = 0.55 + 0.45 * grow;
    const path = (ox: number, oy: number) => {
      ctx.beginPath();
      ctx.moveTo(c.x + (rp.x1 - c.x) * g + ox, c.y + (rp.y1 - c.y) * g + oy);
      ctx.quadraticCurveTo(rp.cx + ox, rp.cy + oy, c.x + (rp.x2 - c.x) * g + ox, c.y + (rp.y2 - c.y) * g + oy);
    };
    const fade = (alpha: number, ox: number) => {
      const lg = ctx.createLinearGradient(rp.x1 + ox, rp.y1, rp.x2 + ox, rp.y2);
      lg.addColorStop(0, `rgba(${INK},0)`);
      lg.addColorStop(0.35, `rgba(${INK},${alpha.toFixed(3)})`);
      lg.addColorStop(0.65, `rgba(${INK},${alpha.toFixed(3)})`);
      lg.addColorStop(1, `rgba(${INK},0)`);
      return lg;
    };
    if (facets > 0.004) {
      // The shadow behind the ridge: the crease drawn far off the canvas,
      // only its blurred shadow landing on the page.
      const k = ctx.getTransform().a;
      ctx.shadowColor = `rgba(${INK},${(0.3 * facets).toFixed(3)})`;
      ctx.shadowBlur = 7 * k;
      ctx.shadowOffsetX = (FAR + rp.bx * 6) * k;
      ctx.shadowOffsetY = rp.by * 6 * k;
      ctx.strokeStyle = fade(1, -FAR);
      ctx.lineWidth = 9;
      path(-FAR, 0);
      ctx.stroke();
      ctx.shadowColor = "transparent";
    }
    ctx.strokeStyle = fade(0.34 * lines, 0);
    ctx.lineWidth = 1;
    path(0, 0);
    ctx.stroke();
    // The ink cracks on the ridge: paper white, seen only across type.
    ctx.strokeStyle = crack(ctx, rp.x1, rp.y1, rp.x2, rp.y2, lines);
    path(-rp.bx * 1.2, -rp.by * 1.2);
    ctx.stroke();
    ctx.restore();
    return true;
  }
  const n = c.folds.length;
  if (pic && facets > 0.03) {
    // Each facet is tilted about its outer edge, one way then the other:
    // the type on it turns with it, and breaks at the folds between.
    for (let i = 0; i < n; i++) {
      const f = c.folds[i];
      const g = c.folds[(i + 1) % n];
      const ft = tip(c, f, grow);
      const gt = tip(c, g, grow);
      const fk = tip(c, f, grow, 0.5);
      const gk = tip(c, g, grow, 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(fk.x, fk.y);
      ctx.lineTo(ft.x, ft.y);
      ctx.lineTo(gt.x, gt.y);
      ctx.lineTo(gk.x, gk.y);
      ctx.closePath();
      ctx.clip();
      bent(0, 0, (i % 2 ? 1 : -1) * 0.03 * facets * (0.5 + c.shade[i]), (ft.x + gt.x) / 2, (ft.y + gt.y) / 2);
      ctx.restore();
    }
  }
  if (facets > 0.004) {
    for (let i = 0; i < n; i++) {
      const s = c.shade[i] * facets;
      if (s < 0.01) continue;
      const f = c.folds[i];
      const g = c.folds[(i + 1) % n];
      const g1 = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * grow);
      g1.addColorStop(0, `rgba(${INK},${(0.2 * s).toFixed(3)})`);
      g1.addColorStop(0.5, `rgba(${INK},${(0.1 * s).toFixed(3)})`);
      g1.addColorStop(1, `rgba(${INK},0)`);
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      const fk = tip(c, f, grow, 0.5);
      const ft = tip(c, f, grow);
      const gk = tip(c, g, grow, 0.5);
      const gt = tip(c, g, grow);
      ctx.lineTo(fk.x, fk.y);
      ctx.lineTo(ft.x, ft.y);
      ctx.lineTo(gt.x, gt.y);
      ctx.lineTo(gk.x, gk.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  // The folds themselves: a hairline that fades out toward its end, and a
  // soft shadow lying on the side away from the light.
  for (let i = 0; i < n; i++) {
    const f = c.folds[i];
    const k = tip(c, f, grow, 0.5);
    const e = tip(c, f, grow);
    const away = Math.cos(f.a + Math.PI / 2) * LIGHT.x + Math.sin(f.a + Math.PI / 2) * LIGHT.y > 0 ? -1 : 1;
    const ox = Math.cos(f.a + Math.PI / 2) * away * 2.5;
    const oy = Math.sin(f.a + Math.PI / 2) * away * 2.5;
    for (const [w, alpha, dx, dy] of [
      [7, 0.07, ox * 1.4, oy * 1.4],
      [1, 0.4, 0, 0],
    ] as const) {
      const lg = ctx.createLinearGradient(c.x, c.y, e.x, e.y);
      lg.addColorStop(0, `rgba(${INK},0)`);
      lg.addColorStop(0.16, `rgba(${INK},${(alpha * lines).toFixed(3)})`);
      lg.addColorStop(0.7, `rgba(${INK},${(alpha * 0.5 * lines).toFixed(3)})`);
      lg.addColorStop(1, `rgba(${INK},0)`);
      ctx.strokeStyle = lg;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(c.x + dx, c.y + dy);
      ctx.lineTo(k.x + dx, k.y + dy);
      ctx.lineTo(e.x + dx, e.y + dy);
      ctx.stroke();
    }
    // The ink cracks on the fold: paper white, seen only across type.
    ctx.strokeStyle = crack(ctx, c.x, c.y, e.x, e.y, lines);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.x - ox * 0.45, c.y - oy * 0.45);
    ctx.lineTo(k.x - ox * 0.45, k.y - oy * 0.45);
    ctx.lineTo(e.x - ox * 0.45, e.y - oy * 0.45);
    ctx.stroke();
  }
  ctx.restore();
  return true;
}

/** `first` is the input that fetched this chunk: a press is answered late
 * rather than not at all. */
export function startPaperFeel(root: HTMLElement, first?: Event) {
  if (!grain) {
    grain = new Image();
    grain.src = "/paper-grain.png";
  }
  // The picture of the page is kept ready (taken in idle time, and again
  // after a scroll or a resize): a press on the "o" must not wait for it.
  let refresh = 0;
  const keep = () => {
    window.clearTimeout(refresh);
    refresh = window.setTimeout(() => whenIdle(() => shoot(root)), 220);
  };
  keep();
  peephole.setFlatTear((at, angle, hooks) => flatTear(root, at, angle, hooks));
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-paper-skip", "");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:4;pointer-events:none";
  root.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => canvas.remove();

  const live: Crumple[] = [];
  let raf = 0;
  let dpr = 1;
  let held: { id: number; x: number; y: number; touch: boolean; moved: number } | null = null;
  const now = () => performance.now() / 1000;
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  // The corner nearest the pointer lifts as it comes close (mouse and pen).
  const corner = { x: 0, y: 0, sx: 1, sy: 1, want: 0, lift: 0 };
  const frame = () => {
    raf = 0;
    const t = now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const pic = shot?.key === shotKey() ? shot : null;
    for (let i = live.length - 1; i >= 0; i--) if (!drawCrumple(ctx, live[i], t, scrollY, still, pic)) live.splice(i, 1);
    const gap = corner.want - corner.lift;
    corner.lift = still || Math.abs(gap) < 0.4 ? corner.want : corner.lift + gap * 0.16;
    drawCorner(ctx, corner.x, corner.y, corner.sx, corner.sy, corner.lift);
    if (live.length || corner.lift !== corner.want) raf = requestAnimationFrame(frame);
  };
  const hover = (e: PointerEvent, reach = CORNER_REACH) => {
    if (e.pointerType === "touch" && e.type === "pointermove") return;
    const right = e.clientX > innerWidth / 2;
    const low = e.clientY > innerHeight / 2;
    const x = right ? innerWidth : 0;
    const y = low ? innerHeight : 0;
    const near = 1 - Math.hypot(e.clientX - x, e.clientY - y) / reach;
    const want = near > 0 ? CORNER_MAX * near * near * (3 - 2 * near) : 0;
    // Changing corners: the old one is down before the new one comes up.
    if ((x !== corner.x || y !== corner.y) && corner.lift < 1) Object.assign(corner, { x, y, sx: right ? -1 : 1, sy: low ? -1 : 1 });
    corner.want = x === corner.x && y === corner.y ? want : 0;
    if (corner.want !== corner.lift) wake();
  };
  const leave = () => {
    corner.want = 0;
    wake();
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const add = (x: number, y: number, r: number, along?: number, holding = false) => {
    const c = along === undefined ? crumple(x, y + scrollY, r, Math.random) : ripple(x, y + scrollY, r, Math.random, along);
    c.born = now();
    c.freed = holding ? Infinity : c.born + IN;
    live.push(c);
    if (live.length > MAX) live.shift();
    wake();
    // The page's picture, for bending the type: taken in an idle moment.
    if (shot?.key !== shotKey()) whenIdle(() => (shoot(root), wake()));
  };
  const free = () => {
    const t = now();
    for (const c of live) if (c.freed === Infinity) c.freed = t;
  };
  const bare = (e: Event) => !(e.target as Element | null)?.closest?.("a,button");

  const onDown = (e: PointerEvent) => {
    if (!bare(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    const touch = e.pointerType === "touch";
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, touch, moved: 0 };
    // A finger may be about to scroll: its crumple waits for the tap. But a
    // finger down near a corner lifts it, for as long as it stays.
    if (!touch) add(e.clientX, e.clientY, 110, undefined, true);
    else hover(e, CORNER_REACH * 1.3);
  };
  const onMove = (e: PointerEvent) => {
    hover(e);
    if (!held || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x;
    const dy = e.clientY - held.y;
    const d = Math.hypot(dx, dy);
    if (held.touch) {
      held.moved += d;
      held.x = e.clientX;
      held.y = e.clientY;
    } else if (d >= DRAG_STEP) {
      held.x = e.clientX;
      held.y = e.clientY;
      add(e.clientX, e.clientY, 50 + Math.random() * 90, Math.atan2(dy, dx), true);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!held || e.pointerId !== held.id) return;
    if (held.touch && e.type === "pointerup" && held.moved < 10) add(e.clientX, e.clientY, 110);
    if (held.touch) leave();
    held = null;
    free();
  };
  const onScroll = () => {
    if (live.length) wake();
    keep();
  };

  size();
  if (first?.type === "pointerdown" && root.contains(first.target as Node)) {
    const e = first as PointerEvent;
    if (bare(e)) add(e.clientX, e.clientY, 110);
  }
  root.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", size);
  document.documentElement.addEventListener("pointerleave", leave);
  const onTear = (e: Event) => flecks((e as CustomEvent<Seam>).detail);
  window.addEventListener("paper-tear", onTear);
  window.addEventListener("resize", keep);
  return () => {
    window.removeEventListener("paper-tear", onTear);
    window.removeEventListener("resize", keep);
    window.clearTimeout(refresh);
    peephole.setFlatTear(null);
    document.documentElement.removeEventListener("pointerleave", leave);
    cancelAnimationFrame(raf);
    root.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", size);
    canvas.remove();
  };
}
