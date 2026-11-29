import { CanvasTexture, SRGBColorSpace, type Texture } from "three";

/**
 * The Cognition logo, redrawn as canvas art: six pointy-top hexagons in a
 * staggered 3x2 honeycomb (the second row shifted half a cell), and, for the
 * lockup, "Cognition" in a regular-weight neo-grotesk to the right of it.
 *
 * Every sign, plaque, badge and screen gets its texture from
 * `cognitionTexture`. To use the real image files instead, add them at the
 * paths below and make `cognitionTexture` return
 * `new TextureLoader().load(COGNITION_LOGO_FILES[art])` (one line).
 */
export const COGNITION_LOGO_FILES = {
  mark: "/brand/cognition-mark.png",
  lockup: "/brand/cognition-lockup.png",
} as const;

export type CognitionArt = keyof typeof COGNITION_LOGO_FILES;

const ROOT3 = Math.sqrt(3);

/** Draws the six-hexagon mark with its top-left corner at (x, y), `h` tall. */
export function drawCognitionMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
) {
  // Mark height = 2r (one hexagon) + 1.5r (the row step) = 3.5r.
  const r = h / 3.5;
  const cell = ROOT3 * r;
  const gap = r * 0.13;
  ctx.beginPath();
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = x + cell / 2 + col * cell + row * (cell / 2);
      const cy = y + r + row * 1.5 * r;
      const rr = r - gap;
      for (let k = 0; k < 6; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 3;
        const px = cx + rr * Math.cos(a);
        const py = cy + rr * Math.sin(a);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }
  ctx.fill();
}

/** Width of the mark at height `h` (3.5 cells of root(3) * r, r = h / 3.5). */
export const cognitionMarkWidth = (h: number) => ROOT3 * h;

/**
 * A plane texture of `pxWidth` x `pxHeight` with the logo centred on `bg`
 * in `ink`. `fill` is how much of the height the mark takes.
 */
export function cognitionTexture(
  art: CognitionArt,
  pxWidth: number,
  pxHeight: number,
  bg: string,
  ink: string,
  fill = 0.56,
): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = pxWidth;
  canvas.height = pxHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, pxWidth, pxHeight);
  ctx.fillStyle = ink;
  let h = pxHeight * fill;
  if (art === "mark") {
    h = Math.min(h, (pxWidth * 0.8) / cognitionMarkWidth(1));
    drawCognitionMark(
      ctx,
      (pxWidth - cognitionMarkWidth(h)) / 2,
      (pxHeight - h) / 2,
      h,
    );
  } else {
    const font = (size: number) =>
      `400 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    // Size the type so its cap height sits just under the mark's height.
    ctx.font = font(100);
    const capPer100 = ctx.measureText("C").actualBoundingBoxAscent || 72;
    const measure = (markH: number) => {
      const size = (markH * 0.88 * 100) / capPer100;
      ctx.font = font(size);
      const text = ctx.measureText("Cognition").width;
      return { size, gap: markH * 0.42, text };
    };
    let m = measure(h);
    const total = () => cognitionMarkWidth(h) + m.gap + m.text;
    if (total() > pxWidth * 0.88) {
      h *= (pxWidth * 0.88) / total();
      m = measure(h);
    }
    const left = (pxWidth - total()) / 2;
    const top = (pxHeight - h) / 2;
    drawCognitionMark(ctx, left, top, h);
    ctx.font = font(m.size);
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Cognition", left + cognitionMarkWidth(h) + m.gap, top + h);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
