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
import { peelSheet, type SheetRect } from "./paperTurn";

/** The page's grain tile, for the back of a turning sheet. */
let grain: HTMLImageElement | null = null;

/** A picture of the sheet in `rect`, as the page is now. */
function picture(root: HTMLElement, rect: SheetRect) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const page = rasterizePage(root, null, dpr).canvas;
  const front = document.createElement("canvas");
  front.width = Math.round(rect.width * dpr);
  front.height = Math.round(rect.height * dpr);
  const x = front.getContext("2d");
  if (!x || !front.width || !front.height) return null;
  x.drawImage(page, -Math.round(rect.left * dpr), -Math.round(rect.top * dpr));
  return front;
}
let ready: { key: string; front: HTMLCanvasElement } | null = null;
const keyOf = (shown: string, rect: SheetRect) => `${shown}|${scrollY}|${rect.top}|${rect.width}x${rect.height}`;

/** A link is about to be used (hover, touch, focus): take the picture now,
 * so the press itself only has to start the turn. */
export function prepare(root: HTMLElement, rect: SheetRect, shown: string) {
  const key = keyOf(shown, rect);
  if (ready?.key === key) return;
  const front = picture(root, rect);
  ready = front && { key, front };
}

/**
 * Turn the page: lay a picture of the sheet showing in `rect` over the page
 * and peel it away (paperTurn.ts). `shown` names the page in the picture.
 * The caller swaps the page underneath as soon as this returns. Null if
 * the picture cannot be taken.
 */
export function peel(root: HTMLElement, rect: SheetRect, shown: string, onFrame?: (ms: number) => void) {
  const front = ready?.key === keyOf(shown, rect) ? ready.front : picture(root, rect);
  ready = null;
  if (!front) return null;
  // QA: `window.__turnScrub` takes over the clock to capture single frames.
  const scrub = (window as { __turnScrub?: (set: (t: number) => void) => void }).__turnScrub;
  return peelSheet({ host: root, front, rect, grain: grain?.complete && grain.naturalWidth ? grain : null, onFrame, scrub });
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
export function drawCrumple(ctx: CanvasRenderingContext2D, c: Crumple, t: number, scrollY: number, still: boolean) {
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
  const rp = c.ripple;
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
    for (let i = live.length - 1; i >= 0; i--) if (!drawCrumple(ctx, live[i], t, scrollY, still)) live.splice(i, 1);
    const gap = corner.want - corner.lift;
    corner.lift = still || Math.abs(gap) < 0.4 ? corner.want : corner.lift + gap * 0.16;
    drawCorner(ctx, corner.x, corner.y, corner.sx, corner.sy, corner.lift);
    if (live.length || corner.lift !== corner.want) raf = requestAnimationFrame(frame);
  };
  const hover = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const right = e.clientX > innerWidth / 2;
    const low = e.clientY > innerHeight / 2;
    const x = right ? innerWidth : 0;
    const y = low ? innerHeight : 0;
    const near = 1 - Math.hypot(e.clientX - x, e.clientY - y) / CORNER_REACH;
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
    // A finger may be about to scroll: its crumple waits for the tap.
    if (!touch) add(e.clientX, e.clientY, 110, undefined, true);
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
    held = null;
    free();
  };
  const onScroll = () => {
    if (live.length) wake();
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
  return () => {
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
