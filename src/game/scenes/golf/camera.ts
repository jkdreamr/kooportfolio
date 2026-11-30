/**
 * Golf camera poses (PLAN_GOLF §4.8): pure functions of the phase and the
 * shot data. The scene applies them in one useFrame. Cuts, not long
 * blends; no camera roll.
 */
export type Pose = { px: number; py: number; pz: number; tx: number; ty: number; tz: number };
export const pose = (): Pose => ({ px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0 });
type H = (x: number, z: number) => number;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Behind the ball looking down the aim line; higher and further back in
 * portrait; rises with the club's reach so the carry ring stays in frame. */
export function address(out: Pose, h: H, x: number, z: number, aim: number, reach: number, portrait: boolean, putt: boolean, pinX: number, pinZ: number) {
  const dx = Math.sin(aim),
    dz = -Math.cos(aim);
  const y = h(x, z);
  if (putt) {
    const d = Math.hypot(pinX - x, pinZ - z);
    // Behind the ball and off to the right, so the golfer (left of the
    // ball, leaning over it) stands aside and the line, cup and flag are
    // clear above the putter.
    // The golfer about 30 % of the frame's height, to the left.
    const back = portrait ? 5.6 : 5;
    const up = (portrait ? 2.2 : 1.9) + Math.min(2.5, d * 0.07);
    const side = portrait ? 0.9 : 1.3;
    out.px = x - dx * back - dz * side;
    out.pz = z - dz * back + dx * side;
    out.py = Math.max(y, h(out.px, out.pz)) + up;
    // Look down the aim line toward the hole, low.
    const look = Math.min(d * 0.85, 14);
    out.tx = x + dx * look - dz * side * 0.35;
    out.tz = z + dz * look + dx * side * 0.35;
    out.ty = h(out.tx, out.tz) - 0.15;
    return out;
  }
  // Behind and a little above the ball, pitched down so the ball sits in
  // the lower third (above the meter) and the hole runs up to the horizon.
  void reach;
  // The golfer about 28 % of the frame's height, beside the line.
  const back = portrait ? 7.4 : 6.6;
  const up = portrait ? 2.3 : 2.1;
  const pitch = (portrait ? 12.5 : 8.5) * (Math.PI / 180);
  // Off to the right of the line, so the golfer (left of the ball) frames
  // the shot instead of hiding it.
  const side = portrait ? 0.7 : 2.1;
  out.px = x - dx * back - dz * side;
  out.pz = z - dz * back + dx * side;
  out.py = Math.max(y + up, h(out.px, out.pz) + 1.2);
  const far = 60;
  out.tx = x + dx * (Math.cos(pitch) * far - back);
  out.tz = z + dz * (Math.cos(pitch) * far - back);
  out.ty = out.py - Math.sin(pitch) * far;
  return out;
}

/** The fly-over: from above the green back down the hole to the address. */
/** Segment lengths of a hole's centreline (computed once per hole). */
export function segments(line: readonly (readonly [number, number])[]) {
  const seg = new Float64Array(line.length - 1);
  for (let i = 0; i + 1 < line.length; i++) seg[i] = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  return seg;
}

/** Intro timeline: fly back down the hole (to 0.68), settle on the tee
 * postcard (0.68-0.78), hold it with a slow push-in (to 0.9), then ease
 * into the address pose. Without a postcard, the fly-back blends straight
 * into the address over the last 25 %. */
export const POSTCARD_AT = 0.84;
export function intro(out: Pose, h: H, u: number, line: readonly (readonly [number, number])[], seg: Float64Array, end: Pose, card: Pose | null = null, nudge: ((p: Pose) => void) | null = null) {
  const n = line.length - 1;
  const [gx, gz] = line[n];
  const [tx, tz] = line[0];
  const k = ease(card ? u / 0.68 : u);
  // A point travelling green → tee along the centreline.
  let len = 0;
  for (let i = 0; i < n; i++) len += seg[i];
  let s = len * (1 - k) + 20 * (1 - k);
  let cx = gx,
    cz = gz;
  for (let i = 0; i < n; i++) {
    if (s <= seg[i] || i === n - 1) {
      const f = Math.min(1, s / seg[i]);
      cx = line[i][0] + (line[i + 1][0] - line[i][0]) * f;
      cz = line[i][1] + (line[i + 1][1] - line[i][1]) * f;
      break;
    }
    s -= seg[i];
  }
  const height = 46 * (1 - k) + 8;
  const fx = out;
  fx.px = cx + (tx - gx) * 0.08;
  fx.pz = cz + (tz - gz) * 0.08;
  fx.py = h(cx, cz) + height;
  // Look at the green early, then down the hole as it backs away.
  fx.tx = gx + (cx - gx) * 0.25;
  fx.tz = gz + (cz - gz) * 0.25;
  fx.ty = h(gx, gz);
  // Side-step crowns that sit on the fly-back's path.
  if (nudge) nudge(fx);
  if (!card) return blend(fx, end, ease((u - 0.75) / 0.25));
  blend(fx, card, ease((u - 0.68) / 0.1));
  if (u > 0.78) {
    // The hold: a slow push-in (0.6 m), so the frame is never frozen.
    const p = Math.min(1, (u - 0.78) / 0.12) * 0.6;
    const dx = card.tx - card.px,
      dy = card.ty - card.py,
      dz = card.tz - card.pz;
    const l = Math.hypot(dx, dy, dz) || 1;
    fx.px += (dx / l) * p;
    fx.py += (dy / l) * p;
    fx.pz += (dz / l) * p;
  }
  return blend(fx, end, ease((u - 0.9) / 0.1));
}
function blend(out: Pose, to: Pose, m: number) {
  if (m <= 0) return out;
  out.px += (to.px - out.px) * m;
  out.py += (to.py - out.py) * m;
  out.pz += (to.pz - out.pz) * m;
  out.tx += (to.tx - out.tx) * m;
  out.ty += (to.ty - out.ty) * m;
  out.tz += (to.tz - out.tz) * m;
  return out;
}

/** A side-on landing camera 12 m from the predicted landing point,
 * looking back up the line at the incoming ball. */
export function landing(out: Pose, h: H, lx: number, lz: number, fromX: number, fromZ: number, side: number) {
  let dx = lx - fromX,
    dz = lz - fromZ;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  const rx = -dz * side,
    rz = dx * side;
  out.px = lx + rx * 12 + dx * 6;
  out.pz = lz + rz * 12 + dz * 6;
  out.py = Math.max(h(out.px, out.pz), h(lx, lz)) + 3.2;
  out.tx = lx;
  out.tz = lz;
  out.ty = h(lx, lz) + 1;
  return out;
}

/** High plan view down the hole (V). */
export function overview(out: Pose, h: H, ballX: number, ballZ: number, pinX: number, pinZ: number, portrait: boolean) {
  const mx = (ballX + pinX) / 2,
    mz = (ballZ + pinZ) / 2;
  const d = Math.hypot(pinX - ballX, pinZ - ballZ);
  const dx = (pinX - ballX) / (d || 1),
    dz = (pinZ - ballZ) / (d || 1);
  const up = Math.max(60, d * (portrait ? 1.5 : 0.95));
  out.px = mx - dx * up * 0.35;
  out.pz = mz - dz * up * 0.35;
  out.py = h(mx, mz) + up;
  out.tx = mx + dx * up * 0.05;
  out.tz = mz + dz * up * 0.05;
  out.ty = h(mx, mz);
  return out;
}

export function lerpPose(out: Pose, a: Pose, k: number) {
  out.px += (a.px - out.px) * k;
  out.py += (a.py - out.py) * k;
  out.pz += (a.pz - out.pz) * k;
  out.tx += (a.tx - out.tx) * k;
  out.ty += (a.ty - out.ty) * k;
  out.tz += (a.tz - out.tz) * k;
  return out;
}
export function copyPose(out: Pose, a: Pose) {
  out.px = a.px;
  out.py = a.py;
  out.pz = a.pz;
  out.tx = a.tx;
  out.ty = a.ty;
  out.tz = a.tz;
  return out;
}
