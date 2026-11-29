import { CanvasTexture, SRGBColorSpace, type Texture } from "three";

/**
 * The Cognition logo on the facade sign, the wall plaque, the desk badge and
 * the screen: the owner's own image files, drawn onto each plane's colour.
 *
 *   public/brand/cognition-mark.png            black hexagon mark
 *   public/brand/cognition-wordmark.png        black mark + "Cognition"
 *   public/brand/cognition-mark-light.png      white / light grey variants,
 *   public/brand/cognition-wordmark-light.png  for dark planes
 *   public/brand/devin-wordmark-light.png      Devin, Cognition's product
 *                                              (the office screens)
 *
 * Transparent PNGs, any size: each is scaled to fit with its own aspect
 * ratio. Until a file loads (or if it is missing) the plane shows a neutral
 * fallback, the word "Cognition" in a regular-weight neo-grotesk, never a
 * redrawn mark.
 */
export type CognitionArt = "mark" | "wordmark" | "devin";

const FILES: Record<CognitionArt, { name: string; dark: boolean }> = {
  mark: { name: "cognition-mark", dark: true },
  wordmark: { name: "cognition-wordmark", dark: true },
  // Devin comes in a light version only.
  devin: { name: "devin-wordmark", dark: false },
};
export const cognitionLogoFile = (art: CognitionArt, light: boolean) =>
  `/brand/${FILES[art].name}${light || !FILES[art].dark ? "-light" : ""}.png`;

// One request per file, shared by every plane that uses it.
const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string) {
  let image = images.get(src);
  if (!image) {
    image = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    images.set(src, image);
  }
  return image;
}

/** Light ink on a dark plane (by the ink's luminance). */
function isLight(ink: string) {
  const hex = ink.replace("#", "");
  const n = parseInt(hex.length === 3 ? hex.replace(/./g, "$&$&") : hex.slice(0, 6), 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 140;
}

/**
 * A plane texture of `pxWidth` x `pxHeight`: `bg`, with the logo centred on
 * it. `fill` is how much of the height the art may take (it also keeps
 * clear of the sides).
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
  // Fallback: the name in type, sized to the same box the art would take.
  const word = art === "devin" ? "Devin" : "Cognition";
  const font = (size: number) =>
    `400 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.font = font(100);
  const capPer100 = ctx.measureText("C").actualBoundingBoxAscent || 72;
  let size = ((pxHeight * fill * (art === "mark" ? 0.6 : 0.8)) * 100) / capPer100;
  ctx.font = font(size);
  const width = ctx.measureText(word).width;
  if (width > pxWidth * 0.86) size *= (pxWidth * 0.86) / width;
  ctx.font = font(size);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(word, pxWidth / 2, (pxHeight + (size * capPer100) / 100) / 2);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  void loadImage(cognitionLogoFile(art, isLight(ink))).then((img) => {
    if (!img) return;
    const scale = Math.min(
      (pxHeight * fill) / img.naturalHeight,
      (pxWidth * 0.86) / img.naturalWidth,
    );
    const w = img.naturalWidth * scale,
      h = img.naturalHeight * scale;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, pxWidth, pxHeight);
    ctx.drawImage(img, (pxWidth - w) / 2, (pxHeight - h) / 2, w, h);
    map.needsUpdate = true;
  });
  return map;
}
