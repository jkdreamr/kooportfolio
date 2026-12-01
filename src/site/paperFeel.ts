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
import { peephole, usePeephole } from "../stage/peephole/controller";
import type { Seam } from "../stage/peephole/tear";
import { cutHalf, flatTear as tear, flecks, makeKit, shadeHalf, type TearHooks, type TearKit } from "./paperRip";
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
  kit = null;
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

/* ------------------------------------------------------------ the tear */

/** The tear through the "o", made ahead of the press (paperRip.ts): the
 * seam, the sky and both halves, for the page as the window shows it now.
 * Only while a flat tear can still happen: once the world is armed the page
 * tears in WebGL and this is let go. */
let kit: { key: string; tear: TearKit } | null = null;
/** The rip's natural direction (controller.ts AUTO_DIR): what a press gets. */
const TEAR_ANGLE = 0.42;
/** Where the controller will put the seam for the letter in `b`. */
function tearPoint(b: Element) {
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.62, seen: r.bottom > 0 && r.top < innerHeight };
}
function prepareTear(root: HTMLElement, still: boolean) {
  const key = shotKey();
  if (still || usePeephole.getState().armed || peephole.env?.webgl === false) return;
  const letter = root.querySelector(".loose-letter");
  if (!letter || shot?.key !== key) return;
  if (kit?.key !== key) {
    const at = tearPoint(letter);
    if (!at.seen) return;
    kit = { key, tear: makeKit(shot, at, TEAR_ANGLE, true) };
  }
  // One step per idle moment (a half's shadow, then its paper): each is a
  // few milliseconds of drawing, none of them a long task.
  const mine = kit;
  const { halves, drafts } = mine.tear;
  const side = halves[0] ? (halves[1] ? 0 : -1) : 1;
  if (!side) return;
  whenIdle(() => {
    if (kit !== mine || shot?.key !== mine.key) return;
    if (drafts[side === 1 ? 0 : 1]) cutHalf(mine.tear, shot, side);
    else shadeHalf(mine.tear, side);
    prepareTear(root, still);
  });
}

/**
 * The tear when the world is not up yet (controller.ts `startFlat`): flat,
 * from the picture of the page, with what was made ahead of the press if it
 * still fits (same window, same scroll, the letter where it was).
 */
export function flatTear(root: HTMLElement, at: { x: number; y: number }, angle: number, hooks: TearHooks) {
  const pic = shoot(root);
  const made = kit?.key === pic.key && kit.tear.angle === angle && Math.hypot(kit.tear.at.x - at.x, kit.tear.at.y - at.y) < 24 ? kit.tear : null;
  const whole = !!made?.halves[0] && !!made.halves[1];
  const torn = tear(made ?? makeKit(pic, at, angle, false), pic, hooks, whole);
  // The picture is spent (it is the tearing page now), and so is the kit.
  kit = null;
  if (torn && whole) shot = null;
  return torn;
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
  // So is the tear itself (prepareTear): the press only has to start it.
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let refresh = 0;
  const keep = () => {
    window.clearTimeout(refresh);
    refresh = window.setTimeout(
      () =>
        whenIdle(() => {
          shoot(root);
          whenIdle(() => prepareTear(root, still));
        }),
      220,
    );
  };
  keep();
  peephole.setFlatTear((at, angle, hooks) => flatTear(root, at, angle, hooks));
  // Armed, the page tears in WebGL: the flat tear's canvases are let go
  // (after the stage has had time to fade up; until then a press is flat).
  let letGo = 0;
  const unarm = usePeephole.subscribe((s, prev) => {
    if (s.armed && !prev.armed) letGo = window.setTimeout(() => (kit = null), 2500);
  });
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
    window.clearTimeout(letGo);
    unarm();
    kit = null;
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
