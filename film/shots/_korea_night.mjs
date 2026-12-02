// Shared builder for the korea-night sequence (j4 to j7d). Film-only.
// Each shot is a straight camera move from `a` to `b` ({ pos, target, fov }) at constant speed, so the cut lands
// on motion and the 8 handle frames after the out point carry on the same move. `ease` (optional) names a curve
// for shots whose move must arrive: "out" (decelerate into the last frame of the shot).
// `a: null` leaves the site's own camera in charge. tick is also called once with f = -1 before the warm-up frames.
// World state: Korea, 23:00 held every frame, avatar and its "you are here" arrow hidden (they live in the 3D
// scene, not the DOM). `prep(page)` runs in Node after the world is up; `tick` is serialised into the page and
// called as tick(t, f, fps, k) before each frame, where k is window.__kn.
export const HANDLE = 8;
export function koreaNight({ id, frames, a, b, ease = "linear", hour = 23, prep, tick, warm = 45, scene = "hub" }) {
  return {
    id,
    frames,
    preroll: 0,
    async setup(page) {
      await page.evaluate((h) => { __film.world("korea"); __film.hour(h); }, hour);
      await page.waitForFunction(() => __film.G().world === "korea" && !__film.G().traveling, null, { timeout: 600000 });
      await page.waitForTimeout(5000);
      // Frosted-glass UI (never in frame: only the canvas is grabbed) stalls the software compositor.
      await page.addStyleTag({ content: "* { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }" });
      if (prep) await prep(page);
      await page.evaluate(([a, b, D, ease, hour, warm, tick]) => {
        const k = (window.__kn = { a, b, D, ease, hour, warm, state: {} });
        k.tick = tick ? (0, eval)("(" + (/^(async\s+)?(function|\(|\w+\s*=>)/.test(tick) ? tick : "function " + tick) + ")") : null;
        k.hide = () => { for (const n of ["village-player", "player-location-arrow"]) { const o = __qa.scene.getObjectByName(n); if (o && !o.__hid) { o.__hid = true; Object.defineProperty(o, "visible", { get: () => false, set() {}, configurable: true }); } } };
        k.cam = (t) => {
          if (!k.a) return null; // the site's own camera (the cruise film)
          let u = t / k.D;
          if (k.ease === "out") u = u >= 1 ? 1 : 1 - (1 - u) * (1 - u);
          const mix = (p, q) => p.map((v, i) => v + (q[i] - v) * u);
          return { pos: mix(k.a.pos, k.b.pos), target: mix(k.a.target, k.b.target), fov: k.a.fov + (k.b.fov - k.a.fov) * u, near: 0.1 };
        };
      }, [a, b, frames / 60, ease, hour, warm, tick ? tick.toString() : null]);
    },
    // After time is frozen: sit on the first frame's camera and let the world settle to it, so frame 0 is a poster.
    pageSetup: function () {
      const k = window.__kn;
      if (k.hour !== null) __film.hour(k.hour);
      k.hide();
      __film.cam = k.cam(0);
      if (k.tick) k.tick(0, -1, 60, k);
      for (let i = 0; i < k.warm; i++) { k.hide(); __film.run(1, 1000 / 60); }
      return __film.grab().then(() => 0);
    },
    frame: function (t, f, fps) {
      const k = window.__kn;
      if (k.hour !== null) __film.hour(k.hour);
      k.hide();
      if (k.tick) k.tick(t, f, fps, k);
      __film.cam = k.cam(t);
      // The first stepped frame of a new page task grabs black here; spend a near-zero step on it.
      if (f === 0) { __film.step(0.001); __qa.gl.getContext().finish(); }
    },
  };
}

// --- v2 flights ---------------------------------------------------------------
// flightTable(points, opts) -> camera samples at 120 Hz for a low, fast flight.
// points: [x, y, z] or { p: [x, y, z], t: seconds } (timed keys; untimed runs are constant speed).
// The lens looks `ahead` metres down its own path (so it banks and turns with it), yawed by `yaw`.
const RATE = 120;
function cr(P, i, u) {
  const n = P.length, g = (j) => (j < 0 ? P[0].map((v, c) => 2 * v - P[1][c]) : j > n - 1 ? P[n - 1].map((v, c) => 2 * v - P[n - 2][c]) : P[j]);
  const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  const kn = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(...a.map((v, c) => b[c] - v))));
  const t1 = kn(p0, p1), t2 = t1 + kn(p1, p2), t3 = t2 + kn(p2, p3), t = t1 + (t2 - t1) * u;
  return p0.map((_, c) => {
    const a1 = (p0[c] * (t1 - t)) / t1 + (p1[c] * t) / t1, a2 = (p1[c] * (t2 - t)) / (t2 - t1) + (p2[c] * (t - t1)) / (t2 - t1), a3 = (p2[c] * (t3 - t)) / (t3 - t2) + (p3[c] * (t - t2)) / (t3 - t2);
    const b1 = (a1 * (t2 - t)) / t2 + (a2 * t) / t2, b2 = (a2 * (t3 - t)) / (t3 - t1) + (a3 * (t - t1)) / (t3 - t1);
    return (b1 * (t2 - t)) / (t2 - t1) + (b2 * (t - t1)) / (t2 - t1);
  });
}
export function flightTable(points, { frames, ahead = 6, fov = 62, yaw = 0, bank = 0.035, maxRoll = 0.3, pitch = 0 }) {
  const keys = points.map((k) => (Array.isArray(k) ? { p: k } : k)), P = keys.map((k) => k.p), T = (frames + HANDLE) / 60;
  // dense polyline with cumulative length, and the length at each key
  const fine = [], along = [], keyLen = [0];
  for (let i = 0; i < P.length - 1; i++) {
    for (let j = 0; j < 64; j++) fine.push(cr(P, i, j / 64));
    keyLen.push(0);
  }
  fine.push(P[P.length - 1]);
  along.push(0);
  for (let i = 1; i < fine.length; i++) along.push(along[i - 1] + Math.hypot(...fine[i].map((v, c) => v - fine[i - 1][c])));
  for (let i = 1; i < P.length; i++) keyLen[i] = along[i * 64];
  const L = along[along.length - 1];
  const at = (d) => {
    if (d <= 0) return fine[0].map((v, c) => v + ((fine[0][c] - fine[1][c]) / (along[1] || 1)) * -d);
    if (d >= L) { const n = fine.length - 1, s = along[n] - along[n - 1] || 1; return fine[n].map((v, c) => v + ((v - fine[n - 1][c]) / s) * (d - L)); }
    let lo = 0, hi = along.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; along[m] < d ? (lo = m) : (hi = m); }
    const f = (d - along[lo]) / (along[hi] - along[lo] || 1);
    return fine[lo].map((v, c) => v + (fine[hi][c] - v) * f);
  };
  // distance against time: linear between timed keys (first key t 0, last key t T unless given)
  keys[0].t ??= 0; keys[keys.length - 1].t ??= T;
  const tk = keys.map((k, i) => [k.t, keyLen[i]]).filter(([t]) => t !== undefined);
  const distRaw = (t) => {
    if (t <= tk[0][0]) return tk[0][1] + ((tk[1][1] - tk[0][1]) / (tk[1][0] - tk[0][0])) * (t - tk[0][0]);
    const n = tk.length - 1;
    if (t >= tk[n][0]) return tk[n][1] + ((tk[n][1] - tk[n - 1][1]) / (tk[n][0] - tk[n - 1][0])) * (t - tk[n][0]);
    let i = 0; while (t > tk[i + 1][0]) i++;
    return tk[i][1] + ((tk[i + 1][1] - tk[i][1]) * (t - tk[i][0])) / (tk[i + 1][0] - tk[i][0]);
  };
  const W = 0.18; // seconds of smoothing so speed changes ease
  const dist = (t) => { let s = 0; for (let j = -8; j <= 8; j++) s += distRaw(t + (j / 8) * W); return s / 17; };
  const N = Math.ceil(T * RATE) + 2, out = [];
  let rolls = [];
  for (let i = 0; i < N; i++) {
    const t = i / RATE, d = dist(t), pos = at(d), a = at(d + ahead), b0 = at(d - 0.6), b1 = at(d + 0.6), b2 = at(d + 1.8);
    const h0 = Math.atan2(b1[0] - b0[0], b1[2] - b0[2]), h1 = Math.atan2(b2[0] - b1[0], b2[2] - b1[2]);
    let dh = h1 - h0; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const speed = (dist(t + 0.05) - dist(t - 0.05)) / 0.1;
    rolls.push(Math.max(-maxRoll, Math.min(maxRoll, bank * (dh / 1.8) * speed * speed))); // lateral acceleration, turned into bank
    let dir = [a[0] - pos[0], a[1] - pos[1] + pitch * ahead, a[2] - pos[2]];
    if (yaw) dir = [dir[0] * Math.cos(yaw) + dir[2] * Math.sin(yaw), dir[1], -dir[0] * Math.sin(yaw) + dir[2] * Math.cos(yaw)];
    out.push({ pos, target: pos.map((v, c) => v + dir[c]), fov, near: 0.1, speed });
  }
  for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - 18); j <= Math.min(N - 1, i + 18); j++) { s += rolls[j]; n++; } out[i].roll = s / n; }
  return out;
}

/** A v2 shot: the world as koreaNight sets it up, the camera on a flightTable. */
export function koreaFlight({ id, frames, points, flight = {}, table, ...rest }) {
  const tab = table ?? flightTable(points, { frames, ...flight });
  const shot = koreaNight({ id, frames, a: null, b: null, ...rest });
  const setup = shot.setup;
  shot.table = tab;
  shot.setup = async (page, opt) => {
    await setup(page, opt);
    await page.evaluate(([tab, rate]) => {
      const k = window.__kn;
      k.cam = (t) => {
        const x = Math.max(0, Math.min(tab.length - 1.001, t * rate)), i = Math.floor(x), u = x - i, A = tab[i], B = tab[i + 1];
        const mix = (p, q) => p.map((v, c) => v + (q[c] - v) * u);
        return { pos: mix(A.pos, B.pos), target: mix(A.target, B.target), fov: A.fov + (B.fov - A.fov) * u, roll: A.roll + (B.roll - A.roll) * u, near: A.near };
      };
    }, [tab, RATE]);
  };
  return shot;
}
