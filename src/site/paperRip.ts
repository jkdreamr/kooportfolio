/**
 * The tear when the world is not up yet (controller.ts `startFlat`), and the
 * loose fibres every tear throws off. Part of the paper chunk (paperFeel.ts).
 *
 * The press has to be answered now, and the world is usually booting at that
 * very moment (parsing the engine, compiling shaders: long tasks on the main
 * thread). So nothing here is redrawn per frame:
 *
 *  - the sky, the two torn halves (each with its shadow baked in) and the
 *    flecks are separate layers, moved by transform/opacity animations that
 *    the compositor runs by itself, however busy the page's own thread is;
 *  - the crack, the one thing that has to be drawn (240 ms), only ever cuts
 *    the lens a little wider out of a picture that is already there;
 *  - the seam, the sky and the halves are made ahead of the press, in idle
 *    time (`prepareTear`), so the press itself only attaches them.
 */
import { buildSeam, seamOffset, type Seam } from "../stage/peephole/tear";

const INK = "31,35,33";
/** Seconds: the crack runs from the "o" to the edges; then, once the world
 * is there, the halves leave. */
const CRACK = 0.24;
const LEAVE = 0.6;
/** The halves are laid under the cracking page this long before its end. */
const UNDER = 0.08;
/** The halves' canvases reach this far (CSS px) past the page, for the
 * shadow their outer edges throw once they have slid into view. */
const PAD = 48;
/** Device pixels per torn half: the page's own sharpness on a laptop screen
 * (1440×900 at 2×), less on bigger windows. */
const MAX_PX = 5_400_000;
/** ...and when they have to be cut during the tear itself. */
const QUICK_PX = 1_800_000;
/** Seam samples are this far apart (CSS px). */
const STEP = 5;
/** The waiting creep is laid out this far ahead (seconds); it has all but
 * stopped long before. */
const CREEP_AT = [0, 0.12, 0.25, 0.4, 0.6, 0.8, 1.05, 1.4, 1.8, 2.3, 3, 3.8, 5, 6.5, 9];
const CREEP_SPAN = CREEP_AT[CREEP_AT.length - 1];
/** Waiting for the world: the halves creep apart, never far. */
const creep = (seconds: number) => 0.05 * (1 - Math.exp(-Math.max(0, seconds) / 1.4));

type Point = { x: number; y: number };
export type Pic = { page: HTMLCanvasElement; dpr: number };
export type TearHooks = { ready: () => boolean; enter: () => void };

/** Everything a tear through `at` along `angle` needs, made before it. */
export type TearKit = {
  at: Point;
  angle: number;
  W: number;
  H: number;
  /** Device pixels per CSS pixel of the halves. */
  dpr: number;
  seam: Seam;
  /** The seam as a polyline: s along it, and the point there. */
  s: Float32Array;
  x: Float32Array;
  y: Float32Array;
  sky: HTMLCanvasElement;
  /** Flap +1, flap −1 (null until cut). */
  halves: [HTMLCanvasElement | null, HTMLCanvasElement | null];
  /** A half's canvas with only its shadow on it yet. */
  drafts: [HTMLCanvasElement | null, HTMLCanvasElement | null];
};

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Behind the paper: the world's sky, not a blank. The horizon colour for
 * this hour (--sky, set before first paint) deepening to blue overhead, with
 * a few soft clouds; painted small, once, and stretched. */
function paintSky(W: number, H: number, dpr: number) {
  const small = canvas(96, 96);
  const sx = small.getContext("2d");
  // Half the page's resolution is plenty for a gradient and four clouds.
  const out = canvas((W * dpr) / 2, (H * dpr) / 2);
  const ox = out.getContext("2d");
  if (!sx || !ox) return out;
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
  ox.imageSmoothingQuality = "high";
  ox.drawImage(small, 0, 0, out.width, out.height);
  return out;
}

/** The seam, its polyline and the sky for a tear of the window as it is now.
 * Cheap (well under a millisecond of arithmetic and one small painting). */
export function makeKit(pic: Pic, at: Point, angle: number, ahead: boolean): TearKit {
  const W = innerWidth;
  const H = innerHeight;
  // Made during the tear itself, the halves are kept light to cut.
  const dpr = Math.min(pic.dpr, Math.sqrt((ahead ? MAX_PX : QUICK_PX) / (W * H)));
  const seam = buildSeam({
    origin: at,
    dir: { x: Math.cos(angle), y: Math.sin(angle) },
    width: W,
    height: H,
    rim: 10,
    seed: (Math.random() * 1e9) | 0,
    amplitude: Math.max(7, Math.min(16, Math.min(W, H) * 0.016)),
  });
  const n = Math.max(2, Math.ceil((seam.sMax - seam.sMin) / STEP)) + 1;
  const s = new Float32Array(n);
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const sv = seam.sMin + ((seam.sMax - seam.sMin) * i) / (n - 1);
    const t = seamOffset(seam, sv);
    s[i] = sv;
    x[i] = at.x + seam.dir.x * sv + seam.normal.x * t;
    y[i] = at.y + seam.dir.y * sv + seam.normal.y * t;
  }
  return { at, angle, W, H, dpr, seam, s, x, y, sky: paintSky(W, H, dpr), halves: [null, null], drafts: [null, null] };
}

/** The whole seam pushed `off(s)` px along its normal, as a path. */
function seamPath(ctx: CanvasRenderingContext2D, kit: TearKit, off: (s: number) => number) {
  const { s, x, y, seam } = kit;
  const n = seam.normal;
  for (let i = 0; i < s.length; i++) {
    const t = off(s[i]);
    if (i === 0) ctx.moveTo(x[i] + n.x * t, y[i] + n.y * t);
    else ctx.lineTo(x[i] + n.x * t, y[i] + n.y * t);
  }
}
const flat = () => 0;

/** Everything on `side` of the seam, out past the window's corners. */
function sidePath(ctx: CanvasRenderingContext2D, kit: TearKit, side: 1 | -1) {
  const { origin: o, dir: d, normal: n } = kit.seam;
  const far = 3 * (kit.W + kit.H);
  ctx.beginPath();
  seamPath(ctx, kit, flat);
  ctx.lineTo(o.x + d.x * far, o.y + d.y * far);
  ctx.lineTo(o.x + d.x * far + n.x * side * far, o.y + d.y * far + n.y * side * far);
  ctx.lineTo(o.x - d.x * far + n.x * side * far, o.y - d.y * far + n.y * side * far);
  ctx.lineTo(o.x - d.x * far, o.y - d.y * far);
  ctx.closePath();
}

/**
 * The first half of cutting a half: its canvas, with the shadow the paper
 * will throw (blurred once, at a quarter of the size, here; never again
 * while it moves). Its own step so that neither is a long one.
 */
export function shadeHalf(kit: TearKit, side: 1 | -1) {
  const slot = side === 1 ? 0 : 1;
  if (kit.drafts[slot]) return;
  const { W, H, dpr } = kit;
  const c = canvas((W + 2 * PAD) * dpr, (H + 2 * PAD) * dpr);
  c.setAttribute("aria-hidden", "true");
  kit.drafts[slot] = c;
  const x = c.getContext("2d");
  // The half's outline, small.
  const q = dpr / 4;
  const mask = canvas((W + 2 * PAD) * q, (H + 2 * PAD) * q);
  const mx = mask.getContext("2d");
  const shade = canvas(mask.width, mask.height);
  const sx = shade.getContext("2d");
  if (!x || !mx || !sx) return;
  mx.setTransform(q, 0, 0, q, PAD * q, PAD * q);
  mx.beginPath();
  mx.rect(0, 0, W, H);
  mx.clip();
  sidePath(mx, kit, side);
  mx.fill();
  // Only its shadow lands on the canvas: the outline is drawn off it.
  const away = mask.width + 64;
  sx.shadowColor = `rgba(${INK},0.38)`;
  sx.shadowBlur = 22 * q;
  sx.shadowOffsetX = away + 4 * q;
  sx.shadowOffsetY = 8 * q;
  sx.drawImage(mask, -away, 0);
  x.drawImage(shade, 0, 0, c.width, c.height);
}

/**
 * Cut one half of the page (flap +1 or −1) onto its canvas, over its
 * shadow: the paper with its fibrous torn edge.
 */
export function cutHalf(kit: TearKit, pic: Pic, side: 1 | -1) {
  const slot = side === 1 ? 0 : 1;
  if (kit.halves[slot]) return;
  shadeHalf(kit, side);
  const { W, H, dpr } = kit;
  const c = kit.drafts[slot]!;
  const x = c.getContext("2d");
  if (!x) return;
  x.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
  x.beginPath();
  x.rect(0, 0, W, H);
  x.clip();
  x.save();
  sidePath(x, kit, side);
  x.clip();
  x.drawImage(pic.page, 0, 0, W, H);
  x.restore();
  // The torn face: a pale, slightly ragged lip, and the dark behind it.
  x.lineJoin = "round";
  x.beginPath();
  seamPath(x, kit, (sv) => side * (1.2 + 0.9 * Math.sin(sv * 1.7)));
  x.strokeStyle = "rgba(253,252,248,0.95)";
  x.lineWidth = 2.6;
  x.stroke();
  x.beginPath();
  seamPath(x, kit, () => side * 3.6);
  x.strokeStyle = `rgba(${INK},0.1)`;
  x.lineWidth = 1.6;
  x.stroke();
  kit.halves[slot] = c;
}

/** Where a half sits with the halves apart by v (0 = just torn, 1 = off the
 * screen): pushed off the seam, turning a little. */
function pose(kit: TearKit, side: 1 | -1, v: number) {
  const n = kit.seam.normal;
  const far = 8 + v * Math.hypot(kit.W, kit.H) * 0.62;
  return `translate(${(n.x * side * far).toFixed(2)}px,${(n.y * side * far).toFixed(2)}px) rotate(${(side * 0.11 * v).toFixed(5)}rad)`;
}

const LAYER = "position:absolute;pointer-events:none;";

/**
 * Tear the page in two. A crack runs out from the "o" along a ragged seam,
 * opening onto the sky; the two halves ease apart, slowly, for as long as
 * the world takes (nothing else is shown: no loading screen); the moment it
 * is `ready` the controller is told to `enter` and the halves slide off the
 * screen with their shadows, the world coming up in the gap. The first frame
 * is drawn before this returns. `owned`: the picture is the caller's to give
 * away (the halves are already cut from it), so it becomes the cracking page
 * itself instead of being copied.
 */
export function flatTear(kit: TearKit, pic: Pic, hooks: TearHooks, mayOwn = false) {
  // QA: `window.__ripScrub` takes over the clock: set(crack 0..1, waited
  // seconds, leave 0..1) draws one frame; leave ≥ 1 ends it.
  const scrub = (window as { __ripScrub?: (set: (crack: number, waited: number, leave: number) => void) => void }).__ripScrub;
  const owned = mayOwn && !scrub;
  const { W, H, seam } = kit;
  const o = seam.origin;
  const view = owned ? pic.page : canvas(W * kit.dpr, H * kit.dpr);
  const ctx = view.getContext("2d");
  if (!ctx) return false;
  const k = view.width / W;
  if (!owned) ctx.drawImage(pic.page, 0, 0, view.width, view.height);
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  // Over the world's loading mark (z 4), which shows through the gap.
  box.style.cssText = "position:fixed;inset:0;z-index:5;pointer-events:none;overflow:hidden;contain:strict";
  kit.sky.style.cssText = `${LAYER}inset:0;width:100%;height:100%;will-change:opacity`;
  view.style.cssText = `${LAYER}inset:0;width:100%;height:100%`;
  view.setAttribute("aria-hidden", "true");
  box.append(kit.sky, view);

  const reachA = -seam.sMin;
  const reachB = seam.sMax;
  let drawn = -1;
  /** The crack at progress f (0..1): a lens cut out of the page along the
   * seam, the sky (the layer underneath) showing in it. It only ever grows,
   * so each frame cuts the new lens out of what is there and edges it. */
  const drawCrack = (f0: number) => {
    const f = 1 - (1 - Math.min(1, Math.max(0, f0))) ** 2.4;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (f < drawn) {
      // Scrubbed backwards (QA): the page whole again first.
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(pic.page, 0, 0, W, H);
    }
    drawn = f;
    const a = -(seam.rim + (reachA - seam.rim) * f);
    const b = seam.rim + (reachB - seam.rim) * Math.max(0, f * 1.08 - 0.08);
    const open = 2 + 6 * f;
    const n = seam.normal;
    const d = seam.dir;
    const ta = seamOffset(seam, a);
    const tb = seamOffset(seam, b);
    const ax = o.x + d.x * a + n.x * ta;
    const ay = o.y + d.y * a + n.y * ta;
    const bx = o.x + d.x * b + n.x * tb;
    const by = o.y + d.y * b + n.y * tb;
    const { s, x, y } = kit;
    let i0 = 0;
    while (i0 < s.length && s[i0] <= a) i0++;
    let i1 = s.length - 1;
    while (i1 >= 0 && s[i1] >= b) i1--;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    for (let i = i0; i <= i1; i++) {
      const sv = s[i];
      const w = open * Math.sqrt(Math.max(0, 1 - Math.abs(sv) / (sv < 0 ? -a : b)));
      ctx.lineTo(x[i] + n.x * w, y[i] + n.y * w);
    }
    ctx.lineTo(bx, by);
    for (let i = i1; i >= i0; i--) {
      const sv = s[i];
      const w = open * Math.sqrt(Math.max(0, 1 - Math.abs(sv) / (sv < 0 ? -a : b)));
      ctx.lineTo(x[i] - n.x * w, y[i] - n.y * w);
    }
    ctx.closePath();
    ctx.globalCompositeOperation = "destination-out";
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(253,252,248,0.9)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  /** Put the halves under the cracking page (flap −1 over flap +1, as its
   * shadow falls), once both are cut: there, they are on screen (and with
   * the compositor) before the page over them steps aside. */
  let placed = false;
  const place = () => {
    const [p, m] = kit.halves;
    if (placed || !p || !m) return false;
    placed = true;
    for (const [c, side] of [
      [p, 1],
      [m, -1],
    ] as const) {
      c.style.cssText = `${LAYER}left:${-PAD}px;top:${-PAD}px;width:${W + 2 * PAD}px;height:${H + 2 * PAD}px;transform-origin:${(o.x + PAD).toFixed(2)}px ${(o.y + PAD).toFixed(2)}px;transform:${pose(kit, side, 0)};will-change:transform`;
      box.insertBefore(c, view);
    }
    return true;
  };
  const animate = (c: HTMLCanvasElement, frames: Keyframe[], options: KeyframeAnimationOptions) =>
    typeof c.animate === "function" ? c.animate(frames, { fill: "both", easing: "linear", ...options }) : null;
  /** The slow parting while the world is awaited, from `delay` seconds on:
   * the compositor's to run. */
  let creeping: (Animation | null)[] = [];
  let creepFrom = 0;
  const startCreep = (delay: number) => {
    creepFrom = performance.now() + delay * 1000;
    creeping = ([1, -1] as const).map((side, i) =>
      animate(
        kit.halves[i]!,
        CREEP_AT.map((at) => ({ offset: at / CREEP_SPAN, transform: pose(kit, side, creep(at)) })),
        { duration: CREEP_SPAN * 1000, delay: delay * 1000 },
      ),
    );
  };
  /** The world is there: the halves leave from wherever they have crept to,
   * and the painted sky gives way to the real one. */
  const startLeave = () => {
    const v0 = creep((performance.now() - creepFrom) / 1000);
    const steps = 16;
    let last: Animation | null = null;
    for (const [i, side] of [
      [0, 1],
      [1, -1],
    ] as const) {
      const c = kit.halves[i]!;
      const frames: Keyframe[] = [];
      for (let j = 0; j <= steps; j++) frames.push({ transform: pose(kit, side, v0 + (1 - v0) * (j / steps) ** 2.1) });
      const leaving = animate(c, frames, { duration: LEAVE * 1000 });
      if (leaving) last = leaving;
      else c.style.transform = pose(kit, side, 1);
    }
    for (const a of creeping) a?.cancel();
    animate(kit.sky, [{ opacity: 1 }, { opacity: 0 }], { duration: LEAVE * 1000 });
    const done = () => box.remove();
    const end = window.setTimeout(done, LEAVE * 1000 + 400);
    last?.finished.then(
      () => {
        window.clearTimeout(end);
        done();
      },
      () => {},
    );
  };

  drawCrack(0);
  document.body.appendChild(box);
  performance.mark?.("rip-first-draw");

  if (scrub) {
    for (const a of creeping) a?.cancel();
    scrub((crack, waited, leave) => {
      cutHalf(kit, pic, 1);
      cutHalf(kit, pic, -1);
      place();
      if (leave >= 1) return box.remove();
      const torn = crack >= 1;
      view.style.visibility = torn ? "hidden" : "";
      for (const h of kit.halves) h!.style.visibility = torn ? "" : "hidden";
      if (!torn) drawCrack(crack);
      const v0 = creep(waited);
      const v = torn ? v0 + (1 - v0) * leave ** 2.1 : 0;
      kit.halves[0]!.style.transform = pose(kit, 1, v);
      kit.halves[1]!.style.transform = pose(kit, -1, v);
      kit.sky.style.opacity = String(1 - (torn ? leave : 0));
    });
    return true;
  }

  flecks(seam);
  let start = 0;
  let frames = 0;
  /** Frames the halves have been composited under the page. */
  let under = 0;
  let torn = false;
  const frame = (now: number) => {
    if (!start) {
      start = now;
      performance.mark?.("rip-first-frame");
    }
    const t = (now - start) / 1000;
    const t0 = performance.now();
    frames++;
    if (!placed) {
      // Not made ahead of the press: the halves are cut during the crack,
      // off the first frames, one a frame.
      if (frames >= 3) cutHalf(kit, pic, kit.halves[0] ? -1 : 1);
      // They go under the page for the crack's last few frames only: until
      // then the crack is one small drawing over the sky and nothing else.
      if (t > CRACK - UNDER && place()) startCreep(Math.max(0, CRACK - t));
    } else under++;
    if (!torn) {
      if (t < CRACK || under < 2) drawCrack(t / CRACK);
      else {
        // The halves have been on screen (under the page) for two frames:
        // the cracked page steps aside in one.
        torn = true;
        view.remove();
      }
    } else if (hooks.ready()) {
      startLeave();
      // The halves are already leaving (on the compositor) when the world's
      // arrival (the HUD mounting, a document-wide restyle) takes this thread.
      requestAnimationFrame(() => window.setTimeout(hooks.enter, 0));
      (window as { __ripCosts?: number[] }).__ripCosts?.push(performance.now() - t0);
      return;
    }
    (window as { __ripCosts?: number[] }).__ripCosts?.push(performance.now() - t0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}

/**
 * The tear throws off loose fibres: small flecks of paper leave the seam as
 * it opens, drift a little way with a slow turn, and are gone in a second.
 * White on white they barely show; over the world in the gap, and by their
 * own small shadows, they do. Each is its own small layer on a path worked
 * out here, once: the compositor flies them.
 */
export function flecks(seam: Seam, rand: () => number = Math.random) {
  const box = document.createElement("div");
  if (typeof box.animate !== "function") return;
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:6;pointer-events:none;overflow:hidden;contain:strict";
  const reach = Math.max(-seam.sMin, seam.sMax);
  const STEPS = 10;
  let longest = 0;
  for (let i = 0; i < 34; i++) {
    const s = seam.sMin + (seam.sMax - seam.sMin) * rand();
    const side = rand() < 0.5 ? -1 : 1;
    const out = side * (30 + 110 * rand());
    const along = (rand() - 0.5) * 60;
    const at = (Math.abs(s) / reach) * 0.42;
    const x = seam.origin.x + seam.dir.x * s + seam.normal.x * side * 4;
    const y = seam.origin.y + seam.dir.y * s + seam.normal.y * side * 4;
    const vx = seam.normal.x * out + seam.dir.x * along;
    const vy = seam.normal.y * out + seam.dir.y * along - 20;
    const spin = (rand() - 0.5) * 9;
    const a = rand() * 6.28;
    const w = 1.5 + 4.5 * rand() * rand();
    const h = 0.8 + 1.6 * rand();
    const life = 0.7 + 0.8 * rand();
    const el = document.createElement("i");
    el.style.cssText = `position:absolute;left:${(-w / 2).toFixed(2)}px;top:${(-h / 2).toFixed(2)}px;width:${w.toFixed(2)}px;height:${h.toFixed(2)}px;background:rgb(253,252,248);box-shadow:1.5px 2.5px 0 rgba(${INK},0.22);opacity:0;will-change:transform,opacity`;
    const frames: Keyframe[] = [];
    for (let j = 0; j <= STEPS; j++) {
      const age = (life * j) / STEPS;
      // Air takes the speed off; a fleck falls slowly.
      const k = (1 - Math.exp(-3.2 * age)) / 3.2;
      frames.push({
        transform: `translate(${(x + vx * k).toFixed(2)}px,${(y + vy * k + 55 * age * age).toFixed(2)}px) rotate(${(a + spin * age).toFixed(3)}rad)`,
        opacity: Math.min(1, (life - age) / 0.35),
      });
    }
    el.animate(frames, { duration: life * 1000, delay: at * 1000, fill: "forwards", easing: "linear" });
    box.appendChild(el);
    longest = Math.max(longest, at + life);
  }
  document.body.appendChild(box);
  window.setTimeout(() => box.remove(), longest * 1000 + 120);
}
