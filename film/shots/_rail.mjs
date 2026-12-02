// The real Home->Stanford journey track: engine [x, z] at progress 0, 0.005, ... 0.485 (sampled by film/scout/rail.mjs; rail y = 1,
// carriage roofs about y 3.5, three cars 5.5 apart, 19.3 units/s at the real 14 s ride). trainCam builds a camera table
// relative to the engine: keys { t, rel (units ahead of the engine along the track), lat (+ = island side), y, ahead (look-ahead
// distance along the track; 0 = look square across the track), tlat, ty, fov, roll(deg) }, smoothly interpolated.
export const TRACK = [[-49.76, -18], [-49.66, -19.35], [-49.46, -20.69], [-49.16, -22.02], [-48.79, -23.32], [-48.38, -24.61], [-47.93, -25.9], [-47.5, -27.18], [-47.09, -28.48], [-46.74, -29.78], [-46.43, -31.11], [-46.19, -32.44], [-45.97, -33.78], [-45.77, -35.12], [-45.55, -36.46], [-45.32, -37.8], [-45.03, -39.12], [-44.69, -40.44], [-44.29, -41.73], [-43.82, -43], [-43.26, -44.24], [-42.63, -45.44], [-41.91, -46.59], [-41.11, -47.69], [-40.23, -48.72], [-39.27, -49.68], [-38.24, -50.55], [-37.14, -51.35], [-35.99, -52.06], [-34.78, -52.69], [-33.54, -53.23], [-32.26, -53.69], [-30.96, -54.07], [-29.64, -54.38], [-28.3, -54.62], [-26.96, -54.79], [-25.61, -54.91], [-24.25, -54.97], [-22.9, -54.98], [-21.54, -54.95], [-20.18, -54.87], [-18.83, -54.75], [-17.49, -54.6], [-16.14, -54.41], [-14.8, -54.19], [-13.47, -53.95], [-12.14, -53.68], [-10.81, -53.4], [-9.49, -53.1], [-8.17, -52.8], [-6.84, -52.49], [-5.52, -52.19], [-4.19, -51.9], [-2.87, -51.62], [-1.54, -51.34], [-0.21, -51.06], [1.11, -50.76], [2.43, -50.44], [3.74, -50.09], [5.04, -49.69], [6.32, -49.26], [7.59, -48.79], [8.85, -48.28], [10.1, -47.76], [11.35, -47.22], [12.59, -46.68], [13.84, -46.15], [15.1, -45.64], [16.37, -45.15], [17.64, -44.7], [18.93, -44.28], [20.23, -43.89], [21.54, -43.53], [22.85, -43.19], [24.17, -42.86], [25.49, -42.52], [26.8, -42.18], [28.1, -41.8], [29.39, -41.39], [30.67, -40.92], [31.91, -40.38], [33.11, -39.75], [34.25, -39.01], [35.3, -38.16], [36.24, -37.18], [37.05, -36.1], [37.73, -34.92], [38.28, -33.68], [38.74, -32.4], [39.14, -31.11], [39.53, -29.81], [39.93, -28.51], [40.35, -27.22], [40.8, -25.94], [41.28, -24.67], [41.76, -23.4], [42.23, -22.13], [42.68, -20.85]];
const cum = [0]; for (let i = 1; i < TRACK.length; i++) cum.push(cum[i - 1] + Math.hypot(TRACK[i][0] - TRACK[i - 1][0], TRACK[i][1] - TRACK[i - 1][1]));
export const distAt = (p) => { const x = Math.max(0, Math.min(TRACK.length - 1.001, p / 0.005)), i = Math.floor(x); return cum[i] + (cum[i + 1] - cum[i]) * (x - i); };
export function at(d) {
  let i = 0; while (i < cum.length - 2 && cum[i + 1] < d) i++;
  const u = (d - cum[i]) / (cum[i + 1] - cum[i]), a = TRACK[i], b = TRACK[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l };
}
const smooth = (x) => x * x * (3 - 2 * x);
function key(keys, t, k, def) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], u0 = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))), u = keys[0].lin ? u0 : smooth(u0); // keys[0].lin: linear between keys
  const va = a[k] ?? def, vb = b[k] ?? def; return va + (vb - va) * u;
}
// Smoothed track point (averages the polyline over +-1.5 units so the camera does not tick at sample joints).
function soft(d) { let x = 0, z = 0, dx = 0, dz = 0; for (let j = -3; j <= 3; j++) { const q = at(d + j * 0.5); x += q.x; z += q.z; dx += q.dx; dz += q.dz; } const l = Math.hypot(dx, dz); return { x: x / 7, z: z / 7, dx: dx / l, dz: dz / l }; }
// rate = journey scrub speed relative to the app's real 14 s ride.
export function trainCam(p0, keys, frames, handles = 10, rate = 1) {
  const tab = [];
  for (let f = 0; f <= frames + handles; f++) {
    const t = f / 60, pr = p0 + (rate * t) / 14, E = distAt(Math.min(0.485, pr)) + Math.max(0, pr - 0.485) * 14 * 19.3;
    const c = E + key(keys, t, "rel", 0), q = soft(c), lat = key(keys, t, "lat", 0), ah = key(keys, t, "ahead", 14), g = soft(c + ah), tl = key(keys, t, "tlat", 0);
    const pos = [q.x - q.dz * lat, key(keys, t, "y", 4.4), q.z + q.dx * lat];
    const far = key(keys, t, "across", 0); // 1 = look square across the track from the island side
    const fwd = [g.x - g.dz * tl, key(keys, t, "ty", 2.6), g.z + g.dx * tl], acr = [q.x + q.dz * 6, pos[1], q.z - q.dx * 6];
    tab.push({ pos: pos.map((v) => +v.toFixed(3)), target: fwd.map((v, i) => +(v + (acr[i] - v) * far).toFixed(3)), fov: +key(keys, t, "fov", 60).toFixed(2), roll: +(key(keys, t, "roll", 0) * Math.PI / 180).toFixed(4) });
  }
  // The lens heading is re-cut to one constant-rate turn from the first frame's heading to the last frame's (the real
  // track wiggles a few degrees each way, which would otherwise pan the lens back and forth). Pitch is kept.
  const yawOf = (c) => Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
  const y0 = yawOf(tab[0]); let y1 = yawOf(tab[tab.length - 1]); while (y1 - y0 > Math.PI) y1 -= 2 * Math.PI; while (y1 - y0 < -Math.PI) y1 += 2 * Math.PI;
  tab.forEach((c, i) => { const y = y0 + ((y1 - y0) * i) / (tab.length - 1), h = Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2]), k = 20 / h;
    c.target = [c.pos[0] + Math.sin(y) * 20, c.pos[1] + (c.target[1] - c.pos[1]) * k, c.pos[2] + Math.cos(y) * 20].map((v) => +v.toFixed(4)); });
  return `{ const TAB = ${JSON.stringify(tab)}; const x = Math.min(TAB.length - 1, t * 60), i = Math.min(TAB.length - 2, Math.floor(x)), u = x - i, A = TAB[i], B = TAB[i + 1], L = (a, b) => a + (b - a) * u; window.__film.cam = { pos: A.pos.map((v, k) => L(v, B.pos[k])), target: A.target.map((v, k) => L(v, B.target[k])), fov: L(A.fov, B.fov), roll: L(A.roll, B.roll) }; }`;
}

// Device 7 (film/research/launch-films/REPORT.md): hard mounts on the real train. The train runs at SLEEPER * 60 / 7 units/s
// so one sleeper (0.848 apart, film/scout/train.mjs) passes every 7 frames (a quarter beat). Every mount is rigid to the
// train and looks along one shared heading: the track tangent at the engine, smoothed, and forced to turn one way only.
// mounts: [{ from (frame), rel, lat, y, pitch (deg, + up), fov, close: [rel0, rel1] (optional constant-speed creep) }].
export const SLEEPER = 0.848, MOUNT_V = (SLEEPER * 60) / 7;
const progAt = (d) => { let a = 0, b = 0.485; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (distAt(m) < d) a = m; else b = m; } return (a + b) / 2; };
export function mountCam(p0, f0, mounts, frames, { handles = 10, whipIn = 0 } = {}) {
  const D0 = distAt(p0), N = frames + handles, yaw = [];
  const wide = (d) => { let dx = 0, dz = 0; for (let j = -12; j <= 12; j++) { const q = at(d + j * 0.5); dx += q.dx; dz += q.dz; } return Math.atan2(dx, dz); };
  for (let f = 0; f <= N; f++) { let y = wide(D0 + (MOUNT_V * (f0 + f)) / 60); if (f) { while (y - yaw[f - 1] > Math.PI) y -= 2 * Math.PI; while (y - yaw[f - 1] < -Math.PI) y += 2 * Math.PI; y = Math.min(y, yaw[f - 1]); } yaw.push(y); }
  const tab = [], prog = [];
  for (let f = 0; f <= N; f++) {
    let m = mounts[0], next = N + 1; mounts.forEach((k, i) => { if (f >= k.from) { m = k; next = mounts[i + 1] ? mounts[i + 1].from : N + 1; } });
    const E = D0 + (MOUNT_V * (f0 + f)) / 60, rel = m.close ? m.close[0] + ((m.close[1] - m.close[0]) * Math.min(1, (f - m.from) / (Math.min(next, frames) - 1 - m.from))) : m.rel;
    const q = at(E + rel), lat = m.lat || 0, pos = [q.x - q.dz * lat, m.y, q.z + q.dx * lat];
    const w = f < whipIn ? ((45 * Math.PI) / 180) * (1 - f / whipIn) : 0, y = yaw[f] + w, pt = ((m.pitch || 0) * Math.PI) / 180;
    tab.push({ pos: pos.map((v) => +v.toFixed(4)), target: [pos[0] + Math.sin(y) * Math.cos(pt) * 20, pos[1] + Math.sin(pt) * 20, pos[2] + Math.cos(y) * Math.cos(pt) * 20].map((v) => +v.toFixed(4)), fov: m.fov || 60, roll: 0 });
    prog.push(+progAt(E).toFixed(6));
  }
  const code = `{ const TAB = ${JSON.stringify(tab)}; const PR = ${JSON.stringify(prog)}; const i = Math.min(TAB.length - 1, Math.round(t * 60)); home.seek(PR[i]); const A = TAB[i]; window.__film.cam = { pos: A.pos, target: A.target, fov: A.fov, roll: 0 }; }`;
  return { tab, code };
}
