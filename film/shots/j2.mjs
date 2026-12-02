// j2 (126 delivered frames, 9 beats): Korea by day on ONE straight line east at z = 12, lens level. Transition #9: it opens
// under the jet's wing; the wing's trailing edge lifts across the frame and Korea is behind it, flat white paper against
// the sky (film/POPUP.md). SEOUL stands up in 6 m paper letters across the path, Sungnyemun stands up behind them and the
// ground under them on the next beats; the camera flies through the O-U gap and the arch, and the district floods up.
// The jet is the real ride's (the Home -> Korea journey held on its approach); film-side it is flown over the lens.
// Camera table, radii and jet poses: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
export default {
  id: "j2",
  frames: 252,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j2.table, r: j2.radii, jet: j2.jet, title: j2.title, centre: j2.centre });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Run the ride through the veil and hold it on the approach until Korea has mounted and compiled.
    await page.evaluate(() => { let p = 0.3; window.__kdP = 0.6; window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = p = Math.min(window.__kdP, p + 0.01); }, 100); });
    await page.waitForFunction(() => window.__film.G().world === "korea" && window.__qa.journey?.phase === "ride", null, { timeout: 900000 });
    await page.waitForTimeout(20000);
    await page.evaluate(`(async () => ${POPUP})()`);
    await page.evaluate(`(async () => ${LETTERS})()`);
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(15); await __kd.veil(0);
    __kd.hide("player-location-arrow", "village-player");
    // The ride's jet: the group under "in-world-journey" that holds the aircraft. Its transform is taken over film-side
    // (the ride keeps writing position/rotation; the matrix is ours), and it is left out of the paper treatment.
    {
      const T = await import("/node_modules/three/build/three.module.js"), root = __qa.scene.getObjectByName("in-world-journey");
      __qa.journey.seek = 0.6; __film.run(2, 1000 / 60);
      const rp = __kd.ridePose(0.6); let jet = null, best = 1e9; for (const c of root.children) { const d = Math.hypot(c.position.x - rp.x, c.position.y - rp.y, c.position.z - rp.z); if (c.isGroup && d < best) { best = d; jet = c; } }
      if (best > 5) throw new Error("j2: jet not found, nearest group " + best.toFixed(1) + " from the ride pose; children " + root.children.map((c) => c.type + c.position.toArray().map((v) => v.toFixed(0)).join("/")).join(" "));
      jet.traverse((o) => { o.userData.noPop = true; o.frustumCulled = false; });
      // Film-side grade: the jet's underside is in its own shadow (the sun is ahead of it), so its materials are darkened.
      jet.traverse((o) => { if (o.isMesh && o.material?.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.14); } });
      jet.matrixAutoUpdate = false; jet.updateMatrix = () => {}; // the site calls updateMatrix() on it every frame
      const q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
      window.__kdJet = (j) => { e.set(j.rot[0], j.rot[1], j.rot[2], "YXZ"); q.setFromEuler(e); p.set(j.pos[0], j.pos[1], j.pos[2]); jet.matrix.compose(p, q, s); jet.matrixWorldNeedsUpdate = true; };
    }
    // Film-only contact fix: the wall hiker (koreaVisitors city-wall-walker) walks through the gate tunnel on this exact
    // line and would pass through the lens, so he stands beside the path in front of the gate instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "city-wall-walker");
      for (const [k, v] of [["x", -43.6], ["z", 13.6], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
    }
    // SEOUL across the path, facing the camera (west), the O-U opening centred on the line.
    {
      const T = __kdT.title, id = "seoul", add = (z) => __letters.add({ id, text: "SEOUL", at: [T.x, 0, z], heading: -Math.PI / 2, height: 6, gap: 2.8, gapAfter: 2 });
      add(T.z);
      const h = __letters.all[id].hinges; add(T.z - (h[2].position.x + h[3].position.x) / 2);
    }
    const hold = () => { __qa.journey.seek = 0.6; };
    for (const k of [80, 130, 190, 250, 0]) { __film.cam = __kdT.t[k]; __kdJet(__kdT.jet[k]); __popup.set({ centre: __kdT.centre, radius: 400 }); __letters.pop("seoul", 9); for (let i = 0; i < 3; i++) { hold(); __film.run(1, 1000 / 60); } } // draw the line once so nothing compiles mid-shot
    __popup.set({ centre: __kdT.centre, radius: 0, soft: 4 }); __letters.pop("seoul", -1); hold(); __film.run(2, 1000 / 60);
  },
  frame: function (t) {
    const i = Math.round(t * 60);
    __qa.journey.seek = 0.6;
    __popup.set({ centre: __kdT.centre, radius: __kdT.r[Math.min(i, __kdT.r.length - 1)], soft: 4 });
    __letters.pop("seoul", (i - __kdT.title.from) / (27.905 / 4));
    __kdJet(__kdT.jet[Math.min(i, __kdT.jet.length - 1)]);
    __kd.hide("player-location-arrow", "village-player");
    __film.cam = __kdT.t[i];
  },
};
