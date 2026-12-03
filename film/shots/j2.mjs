// j2 (223 delivered frames): Korea by day in ONE shot: east at z = 12 through SEOUL and Sungnyemun, one left arc, north-east
// across the plaza into the market and up over the stall roofs on a crest (the exit to korea-night). Transition #9: it opens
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
  frames: 446,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j2.table, r: j2.radii, jet: j2.jet, sp: j2.spring, crowd: j2.crowd, flock: j2.flock, probe: !!process.env.KD_PROBE, title: j2.title, centre: j2.centre });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Run the ride through the veil and hold it on the approach until Korea has mounted and compiled.
    await page.evaluate(() => { let p = 0.3; window.__kdP = 0.6; window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = p = Math.min(window.__kdP, p + 0.01); }, 100); });
    await page.waitForFunction(() => window.__film.G().world === "korea" && window.__qa.journey?.phase === "ride", null, { timeout: 900000 });
    await page.waitForTimeout(20000);
    // Film-side: colour stays a one-frame step (hard edge) while height springs. popup.mjs ties both to one radius, so the
    // injected source gets two more uniforms: geometry beyond uPopPrev (the ring inked on the last step) is scaled by uPopK.
    const src = [["uPopInk: { value: 1 },", "uPopInk: { value: 1 }, uPopPrev: { value: 0 }, uPopK: { value: 1 },"], ["uniform float uPopOn;", "uniform float uPopOn; uniform float uPopPrev; uniform float uPopK;"],
      ["popW.y = gr + (popW.y - gr) * mix(0.14, 1.0, popBack(g)); }", "popW.y = gr + (popW.y - gr) * mix(0.14, 1.0, popBack(g)); if (uPopOn > 0.5 && g > 0.5 && d0 > uPopPrev) popW.y = gr + (popW.y - gr) * uPopK; }"]]
      .reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error("popup.mjs changed: " + a); return s.split(a).join(b); }, POPUP);
    await page.evaluate(`(async () => ${src})()`);
    await page.evaluate(`(async () => ${LETTERS})()`);
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(16); await __kd.veil(0); // hour 16: korea-night opens on this shot's last frame at 16:00
    __kd.hide("player-location-arrow", "village-player");
    // The ride's jet: the group under "in-world-journey" that holds the aircraft. Its transform is taken over film-side
    // (the ride keeps writing position/rotation; the matrix is ours), and it is left out of the paper treatment.
    {
      const T = await import("/node_modules/three/build/three.module.js"), root = __qa.scene.getObjectByName("in-world-journey");
      __qa.journey.seek = 0.6; __film.run(2, 1000 / 60);
      const rp = __kd.ridePose(0.6); let jet = null, best = 1e9; for (const c of root.children) { const d = Math.hypot(c.position.x - rp.x, c.position.y - rp.y, c.position.z - rp.z); if (c.isGroup && d < best) { best = d; jet = c; } }
      if (best > 5) throw new Error("j2: jet not found, nearest group " + best.toFixed(1) + " from the ride pose; children " + root.children.map((c) => c.type + c.position.toArray().map((v) => v.toFixed(0)).join("/")).join(" "));
      // Its materials are shared with the world, so it gets its own copies (otherwise the paper wave flattens it too).
      jet.traverse((o) => { o.userData.noPop = true; o.frustumCulled = false; if (o.isMesh && o.material && !Array.isArray(o.material)) { o.material = o.material.clone(); if (o.material.color) o.material.color.multiply(new T.Color(0.95, 0.98, 1.15)); } }); // the tint matches the wing colour of j1's last frame (join brightness)
      jet.matrixAutoUpdate = false; jet.updateMatrix = () => {}; // the site calls updateMatrix() on it every frame
      const q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
      window.__kdJet = (j) => { e.set(j.rot[0], j.rot[1], j.rot[2], "YXZ"); q.setFromEuler(e); p.set(j.pos[0], j.pos[1], j.pos[2]); jet.matrix.compose(p, q, s); jet.matrixWorldNeedsUpdate = true; };
    }
    // Film-only contact fix: the wall hiker (koreaVisitors city-wall-walker) walks through the gate tunnel on this exact
    // line and would pass through the lens, so he stands beside the path in front of the gate instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "city-wall-walker");
      for (const [k, v] of [["x", -43.6], ["z", 13.6], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
      // Film-only placement of the site's own Korea villagers: 14 stand along both sides of the north-east line across the plaza
      // into the market, facing it (see paths: j2.crowd).
      (await import("/src/game/core/npcState.ts")).activeNpcActors("korea").filter((v) => v.id !== "city-wall-walker").slice(0, 14).forEach((v, i) => { const [x, z, h] = __kdT.crowd[i];
        for (const [k, val] of [["x", x], ["z", z], ["moving", false], ["heading", h]]) Object.defineProperty(v, k, { get: () => val, set() {}, configurable: true }); });
    }
    // SEOUL across the path, facing the camera (west), the O-U opening centred on the line.
    {
      const T = __kdT.title, id = "seoul", add = (z) => __letters.add({ id, text: "SEOUL", at: [T.x, 0, z], heading: -Math.PI / 2, height: 6, gap: 2.8, gapAfter: 2 });
      add(T.z);
      const h = __letters.all[id].hinges; add(T.z - (h[2].position.x + h[3].position.x) / 2);
    }
    const hold = () => { __qa.journey.seek = 0.6; };
    for (const k of [80, 130, 190, 250, 320, 390, 440, 0]) { __film.cam = __kdT.t[k]; __kdJet(__kdT.jet[k]); __letters.pop("seoul", 9); for (let i = 0; i < 3; i++) { hold(); __film.run(1, 1000 / 60); } } // draw the line once so nothing compiles mid-shot
    // The island is in full colour from the first frame (no paper ground): the pop-up patch stays off; only the letters are paper.
    __popup.off(); __letters.pop("seoul", -1); hold(); __film.run(2, 1000 / 60);
    // Film-only dressing: a copy of the site's own market stalls (korea-food-market) stands along the south side of the
    // promenade east of the gate, facing it (the real market is 60 m north-east); the north side keeps its real bike dock, kiosk, lamps and subway entrance.
    { const m = __qa.scene.getObjectByName("korea-food-market"); if (!m) throw new Error("j2: market not found"); for (const [k, ox] of [13, 46].entries()) { const c = m.clone(); c.name = "film-market-copy" + (k || ""); c.position.set(ox - m.position.x, m.position.y, -0.9 - m.position.z); c.rotation.y = m.rotation.y + Math.PI; m.parent.add(c); } }
    if (__kdT.probe) { const T = await import("/node_modules/three/build/three.module.js"); const rc = new T.Raycaster(); const out = [];
      const c = __qa.scene.getObjectByName("film-market-copy"); c.updateWorldMatrix(true, true); const b = new T.Box3().setFromObject(c); out.push("copy " + b.min.toArray().map((v) => v.toFixed(1)) + " .. " + b.max.toArray().map((v) => v.toFixed(1)));
      __qa.scene.updateMatrixWorld(true);
      for (let x = -34; x <= 34; x += 4) for (const dz of [1, -1]) { rc.set(new T.Vector3(x, 2.5, 12), new T.Vector3(0, 0, dz)); rc.far = 14; const h = rc.intersectObjects(__qa.scene.children, true).find((h) => h.object.visible);
        if (h) { let n = [], o = h.object; while (o) { if (o.name) n.push(o.name); o = o.parent; } out.push([x, dz, h.distance.toFixed(1), n.slice(0, 3).join("<"), h.object.material?.color?.getHexString?.()].join(" ")); } }
      throw new Error("PROBE\n" + out.join("\n")); }
  },
  frame: function (t, f) {
    const x = t * 60, i = Math.round(x); // t is the sub-frame time (motion blur): motion is read at fractional table index x
    __qa.journey.seek = 0.6; __popup.off();
    __letters.pop("seoul", (x - __kdT.title.from) / (27.905 / 4));
    { const j = __kd.at(__kdT.jet, x); __kdJet(i < 7 ? j : { rot: j.rot, pos: [j.pos[0], j.pos[1] - 9000, j.pos[2]] }); } // once the wing has left the top of frame the jet is gone (its tail would otherwise cross the left edge)
    if (i >= __kdT.flock.from) { __qa.runtime.x = __kdT.flock.at[0] + 0.5; __qa.runtime.z = __kdT.flock.at[1] + 0.5; }
    __kd.hide("player-location-arrow", "village-player");
    __film.cam = __kd.at(__kdT.t, x);
  },
};
