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
      if (prep) await prep(page);
      await page.evaluate(([a, b, D, ease, hour, warm, tick]) => {
        const k = (window.__kn = { a, b, D, ease, hour, warm, state: {} });
        k.tick = tick ? (0, eval)("(" + (/^(async\s+)?(function|\(|\w+\s*=>)/.test(tick) ? tick : "function " + tick) + ")") : null;
        k.hide = () => { for (const n of ["village-player", "player-location-arrow"]) { const o = __qa.scene.getObjectByName(n); if (o) o.visible = false; } };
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
