/**
 * Turning a page. The sheet that is showing (everything under the name and
 * the nav) is peeled off the stack: its top edge lifts, rolls toward the
 * reader on a cylinder and travels down the page, the back of the paper
 * coming over with the print ghosting through it, until the whole sheet has
 * rolled away off the bottom edge. The next page is already lying
 * underneath, live and crisp, uncovered from the top down.
 *
 * Drawn in one 2D canvas over the sheet from a picture of the old page (the
 * same rasteriser the tear uses). The fold is a straight line a little off
 * level, so the picture is first turned into the fold's frame, where the
 * cylinder is a matter of horizontal strips: each strip of paper at arc
 * distance d past the fold sits at R·sin(d/R) and is shaded by how far it
 * has turned from the light; past half a turn it lies flat on top, upside
 * down, moving with the fold (the same curl as the tear: peephole/tear.ts).
 * The curl throws one soft shadow on what is under it.
 *
 * No WebGL and no library. Part of the paper chunk (paperFeel.ts), so the
 * entry pays nothing for it.
 */

const INK = "31,35,33";
/** The fold is this far off level (radians): the right side lifts first. */
const TILT = 0.17;
/** Strip of arc, CSS px. */
const STRIP = 2.5;
/** Canvas pixels the effect may fill each frame (keeps phones smooth). */
const MAX_PIXELS = 1_800_000;

export type SheetRect = { left: number; top: number; width: number; height: number };

/** The back of the sheet: paper, its grain, and the print showing through. */
function backOf(front: HTMLCanvasElement, grain: CanvasImageSource | null, grainScale: number) {
  const c = document.createElement("canvas");
  c.width = front.width;
  c.height = front.height;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fbfbf9";
  x.fillRect(0, 0, c.width, c.height);
  if (grain) {
    const p = x.createPattern(grain, "repeat");
    if (p) {
      p.setTransform(new DOMMatrix().scale(grainScale));
      x.globalAlpha = 0.9;
      x.fillStyle = p;
      x.fillRect(0, 0, c.width, c.height);
    }
  }
  x.globalAlpha = 0.09;
  x.globalCompositeOperation = "multiply";
  x.drawImage(front, 0, 0);
  return c;
}

/** Fold position 0..1 over time 0..1: a slow lift, a run, a soft exit. */
export function peelEase(t: number) {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
}

/** Shade (0..1 of ink) of the paper at roll angle phi, lit from above. */
export function rollShade(phi: number) {
  // Front face turning away, then the back face coming over the top: dark
  // at the silhouette, brightest just past the crown.
  if (phi < Math.PI / 2) return 0.3 * Math.sin(phi) ** 2;
  const k = (phi - Math.PI / 2) / (Math.PI / 2);
  return 0.26 * (1 - k) ** 1.6 + 0.05 * k * k;
}

/** A sheet made ready to be peeled: its canvas (not yet on the page) and
 * the function that draws the turn at time t (0..1). */
export type Sheet = { view: HTMLCanvasElement; draw: (t: number) => void; lite: boolean };

/**
 * Everything a turn needs, done ahead of the click (on hover, touch or
 * focus of a link, in idle time): the picture `front` of the sheet in
 * `rect` (CSS px, viewport) turned into the fold's frame, its back, the
 * canvases, and one frame of the curl drawn so nothing is created during
 * the motion. Null if a canvas cannot be had.
 */
export function readySheet(o: { front: HTMLCanvasElement; rect: SheetRect; grain?: CanvasImageSource | null }): Sheet | null {
  const { rect, front } = o;
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
  const make = (cw: number, ch: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(cw * dpr));
    c.height = Math.max(1, Math.round(ch * dpr));
    return c;
  };
  const view = make(w, h);
  view.setAttribute("aria-hidden", "true");
  view.setAttribute("data-paper-skip", "");
  view.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${w}px;height:${h}px;z-index:5;pointer-events:none`;
  const ctx = view.getContext("2d");
  const layer = make(w, h);
  const lx = layer.getContext("2d");
  if (!ctx || !lx) return null;

  // The fold's frame: u along the fold, v across it (down the page).
  const cos = Math.cos(TILT);
  const sin = Math.sin(TILT);
  const corners = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ].map(([x, y]) => [x * cos + y * sin, -x * sin + y * cos]);
  const u0 = Math.min(...corners.map((c) => c[0]));
  const u1 = Math.max(...corners.map((c) => c[0]));
  const v0 = Math.min(...corners.map((c) => c[1]));
  const v1 = Math.max(...corners.map((c) => c[1]));
  const U = u1 - u0;
  const V = v1 - v0;
  /** A picture of the sheet turned into the fold's frame. */
  const turned = (img: HTMLCanvasElement) => {
    const c = make(U, V);
    const x = c.getContext("2d")!;
    x.setTransform(dpr * cos, -dpr * sin, dpr * sin, dpr * cos, -u0 * dpr, -v0 * dpr);
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, w, h);
    return c;
  };
  const face = turned(front);
  const back = turned(backOf(front, o.grain ?? null, front.width / w));
  /** Source rows [a, b) of `img` (frame px) drawn at rows [top, top+height). */
  const slice = (x: CanvasRenderingContext2D, img: HTMLCanvasElement, a: number, b: number, top: number, height: number, flip: boolean) => {
    const sy = (a - v0) * dpr;
    const sh = (b - a) * dpr;
    if (sh <= 0 || height <= 0) return;
    if (!flip) x.drawImage(img, 0, sy, img.width, sh, u0, top, U, height);
    else {
      x.save();
      x.translate(0, top + height);
      x.scale(1, -1);
      x.drawImage(img, 0, sy, img.width, sh, u0, 0, U, height);
      x.restore();
    }
  };
  const shadeBand = (top: number, height: number, style: string | CanvasGradient) => {
    lx.globalCompositeOperation = "source-atop";
    lx.fillStyle = style;
    lx.fillRect(u0, top, U, height);
    lx.globalCompositeOperation = "source-over";
  };

  const draw = (t: number) => {
    const p = peelEase(t);
    // The roll: tight as it starts, full in the middle of the page.
    const R = 12 + 30 * Math.sin(Math.PI * Math.min(1, p * 1.25)) ** 0.7;
    const a = v0 + p * (V + R + 4);
    const half = Math.PI * R;
    const lifted = a - v0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, view.width, view.height);
    ctx.setTransform(dpr * cos, dpr * sin, -dpr * sin, dpr * cos, 0, 0);
    // The page still lying flat.
    if (a < v1) slice(ctx, face, Math.max(a, v0), v1, Math.max(a, v0), v1 - Math.max(a, v0), false);
    // Where the roll leaves the page: the dark of the crease under it.
    const under = ctx.createLinearGradient(0, a - R - 26, 0, a - R * 0.2);
    under.addColorStop(0, `rgba(${INK},0)`);
    under.addColorStop(1, `rgba(${INK},${(0.2 * Math.min(1, lifted / 30)).toFixed(3)})`);
    ctx.fillStyle = under;
    ctx.fillRect(u0, a - R - 26, U, R + 26);

    // The lifted paper, on its own layer (shaded, then shadowed as one).
    lx.setTransform(1, 0, 0, 1, 0, 0);
    lx.clearRect(0, 0, layer.width, layer.height);
    lx.setTransform(dpr * cos, dpr * sin, -dpr * sin, dpr * cos, 0, 0);
    const arc = Math.min(half, lifted);
    for (let d = 0; d < arc; d += STRIP) {
      const e = Math.min(d + STRIP, arc);
      const y0 = a - R * Math.sin(d / R);
      const y1 = a - R * Math.sin(e / R);
      const over = (d + e) / 2 / R > Math.PI / 2;
      const top = Math.min(y0, y1) - 0.35;
      const height = Math.abs(y1 - y0) + 0.7;
      slice(lx, over ? back : face, a - e, a - d, top, height, over);
      shadeBand(top, height, `rgba(${INK},${rollShade((d + e) / 2 / R).toFixed(3)})`);
    }
    if (lifted > half) {
      // Past half a turn: flat on top, upside down, travelling with the fold.
      const len = lifted - half;
      slice(lx, back, v0, a - half, a, len, true);
      const g = lx.createLinearGradient(0, a, 0, a + Math.min(len, 90));
      g.addColorStop(0, `rgba(${INK},0.06)`);
      g.addColorStop(1, `rgba(${INK},0.015)`);
      shadeBand(a, len, g);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // (A device that cannot spare the blur keeps only the crease's shade.)
    if (!sheet.lite) {
      ctx.shadowColor = `rgba(${INK},0.34)`;
      ctx.shadowBlur = (10 + 0.45 * R) * dpr;
      ctx.shadowOffsetX = 3 * dpr;
      ctx.shadowOffsetY = (4 + 0.2 * R) * dpr;
    }
    ctx.drawImage(layer, 0, 0);
    ctx.shadowColor = "transparent";
  };
  const sheet: Sheet = { view, draw, lite: false };
  draw(0.05);
  draw(0);
  return sheet;
}

/**
 * Peel a ready sheet off the page. Its canvas is on the page, showing the
 * whole sheet, before this returns; `done` resolves when the sheet has gone.
 * `onFrame` receives each frame's cost in ms. A device that cannot keep up
 * loses the blurred shadow first.
 */
export function peelSheet(
  sheet: Sheet,
  host: HTMLElement,
  o: { duration?: number; scrub?: (set: (t: number) => void) => void; onFrame?: (ms: number) => void } = {},
): { view: HTMLCanvasElement; done: Promise<void> } {
  const { view, draw } = sheet;
  host.appendChild(view);
  const done = new Promise<void>((resolve) => {
    const end = () => {
      view.remove();
      resolve();
    };
    if (o.scrub) {
      o.scrub((t) => (t >= 1 ? end() : draw(t)));
      return;
    }
    const duration = o.duration ?? 640;
    let start = 0;
    let slow = 0;
    const frame = (now: number) => {
      start ||= now;
      const t = (now - start) / duration;
      if (t >= 1) return end();
      const t0 = performance.now();
      draw(t);
      const cost = performance.now() - t0;
      // Two frames over budget: give up the blur for the rest of the turn.
      if (cost > 8 && ++slow >= 2) sheet.lite = true;
      o.onFrame?.(cost);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  return { view, done };
}
