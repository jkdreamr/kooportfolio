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
        k.hide = () => { __qa.scene.traverse((o) => { if ((o.name === "village-player" || o.name === "player-location-arrow") && !o.__hid) { o.__hid = true; Object.defineProperty(o, "visible", { get: () => o.name === "village-player" && !!k.showAvatar, set: () => {}, configurable: true }); } }); };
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

// --- v3 flights: level horizon, one straight line or one arc, lens along the smoothed heading ------
// arcTable(way, opts) is steady() from film/harness/steady.mjs with the corner rounding (posSmooth, seconds)
// and the heading filter (dirSmooth, seconds) set separately, so a path can stay on its line through a real
// gap (planters, bridge piers, a train door) and still turn slowly. `hold: [x, y, z]` keeps the lens on one
// fixed subject instead of the heading. Every table goes through check().
import { check } from "../harness/steady.mjs";
const RATE = 60;
const vsub = (a, b) => a.map((v, i) => v - b[i]), vlen = (a) => Math.hypot(...a);
function gauss(arr, sigma) {
  if (sigma <= 0) return arr;
  const r = Math.ceil(sigma * 3), w = [];
  for (let j = -r; j <= r; j++) w.push(Math.exp(-(j * j) / (2 * sigma * sigma)));
  return arr.map((_, i) => {
    const acc = arr[0].map(() => 0); let s = 0;
    for (let j = -r; j <= r; j++) { const k = Math.max(0, Math.min(arr.length - 1, i + j)); arr[k].forEach((v, c) => (acc[c] += v * w[j + r])); s += w[j + r]; }
    return acc.map((v) => v / s);
  });
}
export function arcTable(way, { id, frames, fov = 62, ahead = 8, posSmooth = 0.15, dirSmooth = 0.6, pitch = 0, hold = null }) {
  const N = frames + HANDLE + 2, cum = [0];
  for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + vlen(vsub(way[i], way[i - 1])));
  const L = cum[cum.length - 1];
  const at = (d) => { let i = 1; while (i < way.length - 1 && cum[i] < d) i++; const u = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return way[i - 1].map((v, c) => v + (way[i][c] - v) * u); };
  const pos = gauss(Array.from({ length: N + 1 }, (_, f) => at((L * f) / N)), posSmooth * RATE); // constant speed
  let dir = pos.map((_, f) => { const d = vsub(pos[Math.min(N, f + 1)], pos[Math.max(0, f - 1)]), l = vlen(d) || 1; return d.map((v) => v / l); });
  dir = gauss(dir, dirSmooth * RATE);
  const table = pos.map((p, f) => { const d = dir[f], l = vlen(d) || 1; return { pos: p, target: hold ?? [p[0] + (d[0] / l) * ahead, p[1] + (d[1] / l) * ahead + Math.tan(pitch) * ahead, p[2] + (d[2] / l) * ahead], fov, roll: 0, near: 0.1 }; });
  table.lint = check(table, RATE, undefined, id);
  table.speed = L / (N / RATE);
  return table;
}

/** A v2 shot: the world as koreaNight sets it up, the camera on a flightTable. */
export function koreaFlight({ id, frames, points, flight = {}, ...rest }) {
  rest = { ...rest };
  const tab = rest.table ?? arcTable(points, { id, frames, ...flight });
  delete rest.table;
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
        return { pos: mix(A.pos, B.pos), target: mix(A.target, B.target), fov: A.fov + (B.fov - A.fov) * u, roll: 0, near: A.near };
      };
      // Film-only correction (owner: "we can do some edits like that for the video"): the walkers are instanced
      // rigs that stroll across the flight line, and the lens went through their heads. Any rig instance
      // within LENS of the camera path is not drawn (whole character: parts near a culled part go too).
      const S = __qa.scene, V = new S.position.constructor(), M = new S.matrix.constructor(), path = tab.map((c) => c.pos);
      const LENS = 0.85, BODY = 0.6;
      let rigs = [], age = 0;
      k.culled = 0;
      const cull = () => {
        if (age-- <= 0) { age = 20; rigs = []; S.traverse((o) => { if (o.isInstancedMesh && o.instanceMatrix.usage === 35048 && o.geometry.type !== "BoxGeometry" && o.geometry.type !== "PlaneGeometry") rigs.push(o); }); }
        const seeds = [], all = [];
        for (const m of rigs) {
          if (!m.visible) continue;
          for (let i = 0; i < m.count; i++) {
            m.getMatrixAt(i, M); V.setFromMatrixPosition(M).applyMatrix4(m.matrixWorld);
            if (M.elements[0] === 0 && M.elements[5] === 0) continue;
            all.push([m, i, V.x, V.z]);
            for (const q of path) if (V.y < q[1] + 0.6 && V.y > q[1] - 2.2 && Math.hypot(V.x - q[0], V.z - q[2]) < LENS) { seeds.push([V.x, V.z]); break; }
          }
        }
        if (!seeds.length) return;
        const gone = new Set();
        for (const [m, i, x, z] of all) if (seeds.some((q) => Math.hypot(x - q[0], z - q[1]) < BODY)) { m.getMatrixAt(i, M); M.elements.fill(0, 0, 11); m.setMatrixAt(i, M); gone.add(m); k.culled++; }
        for (const m of gone) m.instanceMatrix.needsUpdate = true;
      };
      const before = S.onBeforeRender;
      S.onBeforeRender = function (...a) { before.apply(this, a); cull(); };
    }, [[...tab], RATE]);
  };
  return shot;
}
