// FPV flight paths: Catmull-Rom through waypoints { t (s), p:[x,y,z], fov? }, travelled by arc length with the
// waypoint times as speed control (monotone cubic), looking ahead along the path and banking into turns.
// flight(...)(frame60) -> { pos, target, fov, roll }.
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, s) => a.map((v) => v * s), len = (a) => Math.hypot(...a);
function cr(P, s) {
  const n = P.length, Q = (i) => (i < 0 ? sub(mul(P[0], 2), P[1]) : i > n - 1 ? sub(mul(P[n - 1], 2), P[n - 2]) : P[i]);
  const x = Math.max(0, Math.min(n - 1 - 1e-9, s)), i = Math.floor(x), u = x - i, a = Q(i - 1), b = Q(i), c = Q(i + 1), d = Q(i + 2);
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
}
function pchip(xs, ys) {
  const n = xs.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return (x) => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
export function flight(way, { look = 5, bank = 0.9, maxRoll = 14, fov = 58, lookY = 1 } = {}) {
  const P = way.map((w) => w.p), table = [[0, 0]], arc = [0];
  let prev = P[0], acc = 0;
  for (let i = 0; i < P.length - 1; i++) { for (let j = 1; j <= 100; j++) { const s = i + j / 100, p = cr(P, s); acc += len(sub(p, prev)); prev = p; table.push([acc, s]); } arc.push(acc); }
  const dist = pchip(way.map((w) => w.t), arc), fovAt = pchip(way.map((w) => w.t), way.map((w) => w.fov ?? fov));
  const at = (d) => {
    if (d >= acc) { const e = P[P.length - 1], dir = sub(e, cr(P, P.length - 1.02)); return add(e, mul(dir, (d - acc) / len(dir))); }
    let lo = 0, hi = table.length - 1; d = Math.max(0, d);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; table[mid][0] < d ? (lo = mid) : (hi = mid); }
    const [d0, s0] = table[lo], [d1, s1] = table[hi];
    return cr(P, d1 === d0 ? s0 : s0 + ((s1 - s0) * (d - d0)) / (d1 - d0));
  };
  const yaw = (t) => { const d = dist(t), a = at(d), b = at(d + look); return Math.atan2(b[0] - a[0], b[2] - a[2]); };
  return (f) => {
    const t = way[0].t + f / 60, d = dist(t), pos = at(d), ahead = at(d + look);
    const target = [ahead[0], pos[1] + (ahead[1] - pos[1]) * lookY, ahead[2]];
    let dy = yaw(t + 0.12) - yaw(t - 0.12); while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    const roll = Math.max(-maxRoll, Math.min(maxRoll, ((dy / 0.24) * 180 / Math.PI) * bank * 0.1));
    return { pos, target, fov: fovAt(t), roll };
  };
}
// Explicit camera keys { t (s), p, look:[x,y,z], roll (deg), fov }, each channel monotone-cubic in time. Same output as flight().
export function keyed(keys, { fov = 50 } = {}) {
  const ts = keys.map((k) => k.t), ch = (get) => pchip(ts, keys.map(get));
  const P = [0, 1, 2].map((i) => ch((k) => k.p[i])), L = [0, 1, 2].map((i) => ch((k) => k.look[i])), R = ch((k) => k.roll ?? 0), F = ch((k) => k.fov ?? fov);
  return (f) => { const t = Math.min(ts[ts.length - 1], ts[0] + f / 60); return { pos: P.map((c) => c(t)), target: L.map((c) => c(t)), fov: F(t), roll: R(t) }; };
}
// Frame code for homeShot: plays frames [start, start + frames + handles] of a flight from an embedded table.
export function flightFrames(fly, start, frames, handles = 10) {
  const tab = []; for (let f = 0; f <= frames + handles; f++) { const c = fly(start + f); tab.push({ pos: c.pos.map((v) => +v.toFixed(3)), target: c.target.map((v) => +v.toFixed(3)), fov: +c.fov.toFixed(2), roll: +(c.roll * Math.PI / 180).toFixed(4) }); }
  return `{ const TAB = ${JSON.stringify(tab)}; const x = Math.min(TAB.length - 1, t * 60), i = Math.min(TAB.length - 2, Math.floor(x)), u = x - i, A = TAB[i], B = TAB[i + 1], L = (a, b) => a + (b - a) * u; window.__film.cam = { pos: A.pos.map((v, k) => L(v, B.pos[k])), target: A.target.map((v, k) => L(v, B.target[k])), fov: L(A.fov, B.fov), roll: L(A.roll, B.roll) }; }`;
}
