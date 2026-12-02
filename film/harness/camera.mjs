// Cinematic camera paths: centripetal Catmull-Rom through keys, arc-length reparameterised, eased in time.
// A path is { keys:[{ t, pos:[x,y,z], target:[x,y,z], fov?, roll? }], ease? } with t in seconds from shot start.
// Position and target are splined separately; speed along the curve follows the key times through a
// monotone cubic (no stalls or jumps at keys), so velocity and acceleration stay continuous.
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, s) => a.map((v) => v * s);
const len = (a) => Math.hypot(...a);
function catmull(p0, p1, p2, p3, u, alpha = 0.5) {
  const t0 = 0, t1 = t0 + Math.max(1e-6, len(sub(p1, p0)) ** alpha), t2 = t1 + Math.max(1e-6, len(sub(p2, p1)) ** alpha), t3 = t2 + Math.max(1e-6, len(sub(p3, p2)) ** alpha);
  const t = t1 + (t2 - t1) * u;
  const l = (a, b, ta, tb) => add(mul(a, (tb - t) / (tb - ta)), mul(b, (t - ta) / (tb - ta)));
  const A1 = l(p0, p1, t0, t1), A2 = l(p1, p2, t1, t2), A3 = l(p2, p3, t2, t3);
  const B1 = l(A1, A2, t0, t2), B2 = l(A2, A3, t1, t3);
  return l(B1, B2, t1, t2);
}
function spline(points) {
  const n = points.length;
  const P = (i) => points[Math.max(0, Math.min(n - 1, i))];
  // ghost endpoints by reflection so the ends are not flat
  const g0 = sub(mul(points[0], 2), points[1]), g1 = sub(mul(points[n - 1], 2), points[n - 2]);
  const Q = (i) => (i < 0 ? g0 : i > n - 1 ? g1 : P(i));
  return (s) => {
    const x = Math.max(0, Math.min(n - 1 - 1e-9, s)), i = Math.floor(x);
    return catmull(Q(i - 1), Q(i), Q(i + 1), Q(i + 2), x - i);
  };
}
// Monotone cubic (Fritsch-Carlson) through (x[i], y[i]).
function monotone(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = Math.hypot(a, b);
    if (h > 3) { m[i] = (3 * a * d[i]) / h; m[i + 1] = (3 * b * d[i]) / h; }
  }
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = Math.max(0, Math.min(1, (x - xs[i]) / h)), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
export function cameraPath({ keys, rest = true }) {
  const n = keys.length, ts = keys.map((k) => k.t);
  const posS = spline(keys.map((k) => k.pos)), tgtS = spline(keys.map((k) => k.target));
  // cumulative arc length of the position curve at each key
  const SAMPLES = 64, arc = [0], table = [[0, 0]];
  let prev = posS(0), acc = 0;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 1; j <= SAMPLES; j++) {
      const s = i + j / SAMPLES, p = posS(s);
      acc += len(sub(p, prev)); prev = p; table.push([acc, s]);
    }
    arc.push(acc);
  }
  const distAt = monotone(ts, arc); // distance travelled as a smooth function of time
  const sAtDist = (d) => {
    let lo = 0, hi = table.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; table[mid][0] < d ? (lo = mid) : (hi = mid); }
    const [d0, s0] = table[lo], [d1, s1] = table[hi];
    return d1 === d0 ? s0 : s0 + ((s1 - s0) * (d - d0)) / (d1 - d0);
  };
  const idx = keys.map((_, i) => i), sT = monotone(ts, idx);
  const fov = monotone(ts, keys.map((k) => k.fov ?? keys[0].fov ?? 35));
  const roll = monotone(ts, keys.map((k) => k.roll ?? 0));
  const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const T0 = ts[0], T1 = ts[n - 1];
  return (t) => {
    let tt = Math.max(T0, Math.min(T1, t));
    if (rest) tt = T0 + (T1 - T0) * (0.5 * ((tt - T0) / (T1 - T0)) + 0.5 * smooth((tt - T0) / (T1 - T0))); // soft start/stop
    const s = acc > 1e-6 ? sAtDist(distAt(tt)) : sT(tt);
    return { pos: posS(s), target: tgtS(sT(tt)), fov: fov(tt), roll: roll(tt) };
  };
}
