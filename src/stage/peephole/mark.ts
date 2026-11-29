/**
 * The mark taps leave on the resting page: a dimple pressed into the paper at
 * the "o", a crease through it and, from the third tap, the lips of a
 * hairline crack. Drawn in a small 2D canvas over the letter (the page is
 * DOM at rest), from the same seam and `tapMark` the WebGL sheet uses once
 * the letter is pulled. Three-free, and its own small chunk: the controller
 * fetches it when the page is idle, so it costs the entry nothing.
 *
 * The crack itself is not drawn: `cut` masks it out of the page (a CSS mask
 * on `.portfolio`), so what shows through it is whatever is under the page.
 */
import { gapHalfWidth, mulberry32, seamOffset, type Fronts, type Seam, type TapMark } from "./tear";

/** The page's ink, as an rgb triple. */
const INK = "31,35,33";
/** Light comes from the upper left (as on the sheet: paperShader.ts). */
const LIGHT = (-135 * Math.PI) / 180;
const STEP = 1.5;

/** Side of the square canvas (CSS px) that holds any mark round a hole of this rim. */
function markSize(rim: number) {
  return 2 * Math.ceil(rim + 96);
}

type Ctx = CanvasRenderingContext2D;

/** Trace the seam from s = a to b, pushed `shift` px along its normal. */
function trace(ctx: Ctx, seam: Seam, a: number, b: number, shift: number, move = true) {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / STEP));
  for (let i = 0; i <= n; i++) {
    const s = a + ((b - a) * i) / n;
    const t = seamOffset(seam, s) + shift;
    const x = seam.dir.x * s + seam.normal.x * t;
    const y = seam.dir.y * s + seam.normal.y * t;
    if (i === 0 && move) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/** The open crack as a closed path (both lips), in seam-origin coordinates. */
function slit(ctx: Ctx, seam: Seam, fronts: Fronts, open: number, grow = 0) {
  const n = Math.max(2, Math.ceil((fronts.front - fronts.back) / STEP));
  ctx.beginPath();
  for (const side of [1, -1]) {
    for (let i = 0; i <= n; i++) {
      const u = side > 0 ? i / n : 1 - i / n;
      const s = fronts.back + (fronts.front - fronts.back) * u;
      const t = seamOffset(seam, s) + side * (gapHalfWidth(s, fronts, open) + grow);
      ctx.lineTo(seam.dir.x * s + seam.normal.x * t, seam.dir.y * s + seam.normal.y * t);
    }
  }
  ctx.closePath();
}

/** A soft crescent: only the blurred shadow of an off-canvas arc is kept. */
function crescent(ctx: Ctx, dpr: number, radius: number, toward: number, alpha: number, rgb = INK) {
  const far = 4000;
  ctx.save();
  ctx.shadowColor = `rgba(${rgb},${alpha.toFixed(3)})`;
  ctx.shadowBlur = radius * 0.3 * dpr;
  ctx.shadowOffsetX = far * dpr;
  ctx.lineWidth = radius * 0.3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-far, 0, radius * 0.8, toward - 0.95, toward + 0.95);
  ctx.stroke();
  ctx.restore();
}

/**
 * Paint the mark. `ox, oy` is the hole centre in the canvas (CSS px), `dent`
 * the sim's press depth (negative while the paper pops back out).
 */
function drawMark(
  canvas: HTMLCanvasElement,
  dpr: number,
  ox: number,
  oy: number,
  rim: number,
  seam: Seam | null,
  mark: TapMark | null,
  dent: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);

  // The dimple: its wall toward the light falls into shade, and the whole
  // hollow darkens a touch. Popping back out, the far side shades instead.
  const d = Math.max(-1, Math.min(1.2, dent));
  if (Math.abs(d) > 0.004) {
    // About the letter's own outer edge.
    const R = rim * 1.7 + 5;
    if (d > 0) {
      const hollow = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.15);
      hollow.addColorStop(0, `rgba(${INK},${(0.06 * d).toFixed(3)})`);
      hollow.addColorStop(0.7, `rgba(${INK},${(0.04 * d).toFixed(3)})`);
      hollow.addColorStop(1, `rgba(${INK},0)`);
      ctx.fillStyle = hollow;
      ctx.fillRect(-R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
    }
    crescent(ctx, dpr, R, d > 0 ? LIGHT : LIGHT + Math.PI, Math.min(0.4, 0.3 * Math.abs(d)));
    // The far wall catches the light: paper white over the grain and the ink.
    crescent(ctx, dpr, R, d > 0 ? LIGHT + Math.PI : LIGHT, Math.min(0.6, 0.5 * Math.abs(d)), "255,255,255");
  }
  if (!seam || !mark) return;

  // The crease: a fine dark fold that fades out at both ends, with a light
  // lip beside it that only shows where it crosses the ink.
  const { back, front } = mark.crease;
  const fold = (rgb: string, alpha: number) => {
    const g = ctx.createLinearGradient(seam.dir.x * back, seam.dir.y * back, seam.dir.x * front, seam.dir.y * front);
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.22, `rgba(${rgb},${alpha.toFixed(3)})`);
    g.addColorStop(0.8, `rgba(${rgb},${alpha.toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    return g;
  };
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = fold("255,255,255", 0.55 * mark.depth);
  ctx.beginPath();
  trace(ctx, seam, back, front, 1.3);
  ctx.stroke();
  ctx.strokeStyle = fold(INK, 0.3 * mark.depth);
  ctx.beginPath();
  trace(ctx, seam, back, front, 0);
  ctx.stroke();

  const crack = mark.crack;
  if (!crack) return;
  // The crack's lips: the paper's thickness in shade along the opening, and
  // a few pulled fibres. The opening itself is cut out by the page's mask.
  ctx.save();
  ctx.shadowColor = `rgba(${INK},0.3)`;
  ctx.shadowBlur = 2.5 * dpr;
  ctx.shadowOffsetX = 0.6 * dpr;
  ctx.shadowOffsetY = 1 * dpr;
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = `rgba(${INK},0.5)`;
  slit(ctx, seam, crack, mark.open, 0.2);
  ctx.stroke();
  ctx.restore();
  const rand = mulberry32(seam.seed ^ 0x51ed270b);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = `rgba(${INK},0.3)`;
  ctx.beginPath();
  const fibres = 7 + Math.round((crack.front - crack.back) / 9);
  for (let i = 0; i < fibres; i++) {
    const s = crack.back + (crack.front - crack.back) * (0.06 + 0.88 * rand());
    const side = rand() < 0.5 ? 1 : -1;
    const from = seamOffset(seam, s) + side * gapHalfWidth(s, crack, mark.open);
    const len = side * (1.2 + 2.6 * rand());
    const lean = (rand() - 0.5) * 2.4;
    ctx.moveTo(seam.dir.x * s + seam.normal.x * from, seam.dir.y * s + seam.normal.y * from);
    ctx.lineTo(seam.dir.x * (s + lean) + seam.normal.x * (from + len), seam.dir.y * (s + lean) + seam.normal.y * (from + len));
  }
  ctx.stroke();
}

/**
 * The crack as a mask image (PNG data URL, opaque where the page is open),
 * laid out exactly like the mark canvas.
 */
function crackMask(size: number, dpr: number, ox: number, oy: number, seam: Seam, mark: TapMark) {
  if (!mark.crack) return "";
  const c = document.createElement("canvas");
  c.width = c.height = Math.round(size * dpr);
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
  ctx.fillStyle = "#fff";
  slit(ctx, seam, mark.crack, mark.open);
  ctx.fill();
  return c.toDataURL("image/png");
}

/** Where the counter of the "o" sits in the heading (CSS px), and its size. */
export type GlyphSpot = { x: number; y: number; rim: number };

/**
 * The mark canvas over the letter and the crack mask on the page. The
 * controller owns the state (seam, taps, dent); this places and paints.
 */
export class PaperMark {
  private box: { left: number; top: number; size: number; ox: number; oy: number; dpr: number } | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private heading: HTMLElement,
    private root: HTMLElement,
  ) {}

  /** The layout changed: place the canvas again at the next paint. */
  forget() {
    this.box = null;
  }

  /** Size and place the canvas over the letter, on whole device pixels. */
  private place(g: GlyphSpot) {
    if (this.box) return this.box;
    const m = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = markSize(g.rim);
    const left = Math.round((g.x - size / 2) * dpr) / dpr;
    const top = Math.round((g.y - size / 2) * dpr) / dpr;
    const px = Math.round(size * dpr);
    if (m.width !== px) m.width = m.height = px;
    m.style.width = m.style.height = `${size}px`;
    m.style.left = `${left}px`;
    m.style.top = `${top}px`;
    this.box = { left, top, size, ox: g.x - left, oy: g.y - top, dpr };
    return this.box;
  }

  paint(g: GlyphSpot, seam: Seam | null, mark: TapMark | null, dent: number) {
    const b = this.place(g);
    drawMark(this.canvas, b.dpr, b.ox, b.oy, g.rim, seam, mark, dent);
  }

  /** Cut the tapped crack out of the page, or close it. True when open. */
  cut(g: GlyphSpot | null, seam: Seam | null, mark: TapMark | null) {
    const root = this.root;
    if (!g || !seam || !mark?.crack) {
      root.classList.remove("pp-live");
      return false;
    }
    const b = this.place(g);
    const r = root.getBoundingClientRect();
    const hr = this.heading.getBoundingClientRect();
    const s = root.style;
    s.setProperty("--pp-mask", `url("${crackMask(b.size, b.dpr, b.ox, b.oy, seam, mark)}")`);
    s.setProperty("--pp-mx", `${hr.left - r.left + b.left}px`);
    s.setProperty("--pp-my", `${hr.top - r.top + b.top}px`);
    s.setProperty("--pp-mw", `${b.size}px`);
    s.setProperty("--pp-mh", `${b.size}px`);
    root.classList.add("pp-live");
    return true;
  }
}
