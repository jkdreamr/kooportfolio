// j3 (97 delivered frames): ONE straight line east at 1.1 m by day (j2 ends at 1.1 m; the join needs the same lens height), the normal world: the hanok lane, the school trip, the
// shop fronts and the market street, still moving on the last frame (straight cut out; korea-night continues).
// Camera table: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enterKorea } from "../lib/korea-day.mjs";
import { j3 } from "../lib/korea-day-paths.mjs";
export default {
  id: "j3",
  frames: 194,
  async setup(page) { await enterKorea(page); await page.evaluate((T) => { window.__kdT = T; }, { t: j3.table, walk: j3.walk, dir: j3.dir, from: j3.from, v: j3.v, close: j3.close }); },
  pageSetup: async function () {
    await __kd.dusk(__kdT.t[0], 15); __kd.clock(15);
    // Film-only contact fix: the grandmother (koreaVisitors hanok-grandmother) walks down the middle of the lane on this
    // line and would pass through the lens, so she stands at the side of the lane instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "hanok-grandmother");
      for (const [k, v] of [["x", -44], ["z", -13.9], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
      // Film-only placement of the site's own Korea villagers. The tower fan (koreaVisitors tower-fan) is carried ahead of the lens at the start, back to the lens
      // (the join from j2: see paths j3.walk); 14 others stand along both sides of the street and the market, facing it.
      const all = (await import("/src/game/core/npcState.ts")).activeNpcActors("korea"), pin = (a, x, z, h) => { for (const [k, v] of [["x", x], ["z", z], ["moving", false], ["heading", h]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true }); };
      const [ux, uz] = __kdT.dir, H = Math.atan2(ux, uz);
      window.__kdW = __kdT.walk[0];
      { const w = all.find((a) => a.id === "tower-fan"); for (const [k, v] of [["x", 0], ["z", 1]]) Object.defineProperty(w, k, { get: () => window.__kdW[v], set() {}, configurable: true });
        for (const [k, v] of [["moving", false], ["heading", H]]) Object.defineProperty(w, k, { get: () => v, set() {}, configurable: true }); }
      // Film-only: the market has stalls on its north side only; a copy of the site's own market group (korea-food-market)
      // is turned half a turn about the street line so stalls stand on both sides.
      { const m = __qa.scene.getObjectByName("korea-food-market"); if (!m) throw new Error("j3: market not found"); const c = m.clone(); c.name = "film-market-copy"; c.position.set(64 - m.position.x, m.position.y, -25.7 - m.position.z); c.rotation.y = m.rotation.y + Math.PI; m.parent.add(c); }
      all.filter((a) => a.id !== "tower-fan" && a.id !== "hanok-grandmother").slice(0, 14).forEach((a, i) => { const d = 38 + i * 3.1, s = i % 2 ? 1 : -1, off = 1.25 + (i % 3) * 0.2;
        pin(a, __kdT.from[0] + ux * d - uz * off * s, __kdT.from[1] + uz * d + ux * off * s, H + (s > 0 ? -1 : 1) * Math.PI / 2); });
    }
    for (const k of [60, 120, 190, 0]) { __film.cam = __kdT.t[k]; __film.run(3, 1000 / 60); }
    // She is already running when the shot opens, gaining speed exactly as at the end of j2, so her gait matches across the cut.
    { const [ux, uz] = __kdT.dir, w = __kdT.walk[0], d = __kdT.v / 30; for (let n = 24; n >= 1; n--) { const b = d * n - __kdT.close * n * n; window.__kdW = [w[0] - ux * b, w[1] - uz * b]; __film.run(1, 1000 / 30); } }
  },
  frame: function (t) { window.__kdW = __kdT.walk[Math.round(t * 60)]; __kd.hide("player-location-arrow", "village-player"); __film.cam = __kdT.t[Math.round(t * 60)]; },
};
