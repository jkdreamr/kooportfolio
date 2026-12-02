// Steady flight: the only camera rig allowed for moving shots (owner: "camera movements are not clean at all,
// why does it go side to side so much"). Rules it enforces:
//   - no roll, ever (the horizon stays level);
//   - the path is a straight line or ONE arc: waypoints are smoothed, never woven between;
//   - the lens heading is the path direction low-pass filtered over ~1 s, so it never swings back;
//   - speed changes only through one ease (constant by default).
// steady(way, { frames, fps=60, fov=55, ahead=8, smooth=0.5, pitch=0, ease=null }) -> [{ pos, target, fov, roll:0 }] per frame,
// with `way` = [[x,y,z], ...] (at least 2). lint(table, fps) returns { yawRate, pitchRate, reversals, roll } and
// check(table, fps, limits?) throws if a shot would swing.
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, s) => a.map((v) => v * s), len = (a) => Math.hypot(...a);
const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
function polyline(way, n) { // resample by arc length to n+1 points
  const cum = [0]; for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + len(sub(way[i], way[i - 1])));
  const L = cum[cum.length - 1], at = (d) => { let i = 1; while (i < way.length - 1 && cum[i] < d) i++; const seg = cum[i] - cum[i - 1] || 1; return lerp(way[i - 1], way[i], Math.max(0, Math.min(1.5, (d - cum[i - 1]) / seg))); };
  return { L, pts: Array.from({ length: n + 1 }, (_, k) => at((L * k) / n)), at };
}
function gauss(arr, sigma) { // Gaussian smoothing of a list of vectors, ends clamped
  if (sigma <= 0) return arr; const r = Math.ceil(sigma * 3), w = []; for (let j = -r; j <= r; j++) w.push(Math.exp(-(j * j) / (2 * sigma * sigma)));
  return arr.map((_, i) => { let acc = arr[0].map(() => 0), s = 0; for (let j = -r; j <= r; j++) { const k = Math.max(0, Math.min(arr.length - 1, i + j)); acc = add(acc, mul(arr[k], w[j + r])); s += w[j + r]; } return mul(acc, 1 / s); });
}
export function steady(way, { frames, fps = 60, fov = 55, ahead = 8, smooth = 0.5, pitch = 0, ease = null, handles = 10 } = {}) {
  const N = frames + handles, { L, at } = polyline(way, 1);
  const prog = (f) => { const u = f / frames; return L * (ease ? ease(Math.min(1, u)) + Math.max(0, u - 1) : u); };
  const sig = smooth * fps;
  const raw = Array.from({ length: N + 1 }, (_, f) => at(prog(f)));
  const pos = gauss(raw, sig * 0.6); // rounds corners into one arc; ends stay on the line
  let dir = pos.map((p, f) => { const a = pos[Math.max(0, f - 1)], b = pos[Math.min(N, f + 1)], d = sub(b, a), l = len(d) || 1; return mul(d, 1 / l); });
  dir = gauss(dir, sig);
  return pos.map((p, f) => { const d = dir[f], l = len(d) || 1; return { pos: p, target: [p[0] + (d[0] / l) * ahead, p[1] + (d[1] / l) * ahead - Math.tan(pitch) * ahead, p[2] + (d[2] / l) * ahead], fov, roll: 0 }; });
}
export function lint(table, fps = 60) {
  const yaw = table.map((c) => Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2])), pit = table.map((c) => Math.atan2(c.target[1] - c.pos[1], Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2])));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), deg = 180 / Math.PI;
  const k = Math.max(1, Math.round(fps / 6)), rate = (arr, i) => (wrap(arr[Math.min(arr.length - 1, i + k)] - arr[Math.max(0, i - k)]) * deg * fps) / (Math.min(arr.length - 1, i + k) - Math.max(0, i - k));
  let yawRate = 0, pitchRate = 0, reversals = 0, last = 0, roll = 0;
  for (let i = 0; i < table.length; i++) {
    const y = rate(yaw, i), p = rate(pit, i); yawRate = Math.max(yawRate, Math.abs(y)); pitchRate = Math.max(pitchRate, Math.abs(p));
    const s = Math.abs(y) < 3 ? 0 : Math.sign(y); if (s && last && s !== last) reversals++; if (s) last = s;
    roll = Math.max(roll, Math.abs(table[i].roll || 0) * (Math.abs(table[i].roll || 0) > Math.PI ? 1 : deg));
  }
  return { yawRate: +yawRate.toFixed(1), pitchRate: +pitchRate.toFixed(1), reversals, roll: +roll.toFixed(1) };
}
export function check(table, fps = 60, { yawRate = 40, pitchRate = 40, reversals = 0, roll = 0.01 } = {}, id = "shot") {
  const m = lint(table, fps), bad = Object.entries({ yawRate, pitchRate, reversals, roll }).filter(([k, v]) => m[k] > v).map(([k, v]) => `${k} ${m[k]} > ${v}`);
  if (bad.length) throw new Error(`${id}: camera not steady: ${bad.join(", ")}`);
  return m;
}
