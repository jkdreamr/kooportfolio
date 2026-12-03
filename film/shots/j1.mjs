// j1 (56 delivered frames, 4 beats): the real Home -> Korea jet journey in flight, seen from behind and above (small, just
// right of centre); the camera closes on it along one straight line with a lens that never turns until the top of its
// left wing fills the picture. j2 (Korea) opens under that wing: transition #9.
// Camera table: film/lib/korea-day-paths.mjs (passes steady.mjs check()). Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j1 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j1",
  frames: 112,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j1.table, p: j1.p, hour: j1.hour, jet: j1.jet, sky: j1.sky, hide: j1.hide });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Hold the ride at the start of the shot while assets settle in real time.
    await page.evaluate(() => { window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = __kdT.p[0]; }, 100); });
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(__kdT.hour ?? 15);
    __kd.hide(...__kdT.hide);
    await __kd.veil(0);
    __film.cam = __kdT.t[0];
    __qa.journey.seek = __kdT.p[0]; __film.run(2, 1000 / 60);
    // Film-only: the ride's jet is flown by the shot (same track, lifted into clear sky, with its own bank); the ride keeps
    // writing position/rotation, the matrix is ours.
    {
      const root = __qa.scene.getObjectByName("in-world-journey"), rp = __kd.jetPose(__kdT.p[0]); let jet = null, best = 1e9;
      for (const c of root.children) { const d = Math.hypot(c.position.x - rp.x, c.position.y - rp.y, c.position.z - rp.z); if (c.isGroup && d < best) { best = d; jet = c; } }
      if (best > 5) throw new Error("j1: jet not found, nearest group " + best.toFixed(1));
      jet.traverse((o) => { o.frustumCulled = false; });
      jet.matrixAutoUpdate = false; jet.updateMatrix = () => {};
      const q = jet.quaternion.clone(), e = jet.rotation.clone(), p = jet.position.clone(), s = p.clone().set(1, 1, 1);
      window.__kdJet = (j) => { e.set(j.rot[0], j.rot[1], j.rot[2], "YXZ"); q.setFromEuler(e); p.set(j.pos[0], j.pos[1], j.pos[2]); jet.matrix.compose(p, q, s); jet.matrixWorldNeedsUpdate = true; };
      __kdJet(__kdT.jet[0]);
    // Film-only: the jet's white wingtip strobes and red beacons flash for one or two frames at a time (JetFlight.tsx), which
    // reads as flicker and is not in the Ksig frame this shot opens on; they are held off. The steady nav lights stay.
    { let n = 0; root.traverse((o) => { if (!o.isInstancedMesh || o.instanceMatrix.count !== 16) return; n++; const set = o.setColorAt.bind(o);
        o.setColorAt = (i, c) => { const strobe = c.r > 0.95 && c.r === c.g && c.g === c.b, beacon = c.r > 0 && c.g / c.r < 0.03 && c.b / c.r < 0.015; if (strobe || beacon) c.multiplyScalar(0); set(i, c); }; });
      if (!n) throw new Error("j1: jet glow mesh not found"); }
    // Film-only: the ride's vapour puffs (contrails, wing vapour) are not in the Ksig frame and popped on two frames in; they are not drawn.
    root.traverse((o) => { if (o.isInstancedMesh && o.instanceMatrix.count !== 16) Object.defineProperty(o, "count", { get: () => 0, set() {}, configurable: true }); });
    }
    // Film-only: the sky is the last frame of Ksig (its measured top and bottom rows), with no sun, moon or stars.
    {
      let sky = null; __qa.scene.traverse((o) => { if (o.material?.uniforms?.topColor && o.material.uniforms.horizonColor) sky = o; });
      if (!sky) throw new Error("j1: sky not found");
      const u = sky.material.uniforms, col = (c) => u.topColor.value.clone().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, "srgb");
      u.topColor.value = col(__kdT.sky[0]); u.midColor.value = col(__kdT.sky[1]); u.horizonColor.value = col(__kdT.sky[2]);
      for (const k of ["sunShown", "night"]) Object.defineProperty(u[k], "value", { get: () => 0, set() {}, configurable: true });
    }
    for (let i = 0; i < 6; i++) { __qa.journey.seek = __kdT.p[0]; __film.run(1, 1000 / 60); }
  },
  frame: function (t, f, fps) {
    const x = t * 60; // t is the sub-frame time (motion blur): everything here is motion, read at fractional table index
    __qa.journey.seek = __kd.at(__kdT.p, x) - 1 / fps / 18; // the ride advances one frame (dt / 18 s) after the seek
    __kd.hide(...__kdT.hide);
    __kdJet(__kd.at(__kdT.jet, x));
    __film.cam = __kd.at(__kdT.t, x);
  },
};
