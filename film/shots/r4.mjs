// Ring 4 (proof): out of the dark disc, the basketball rim seen from straight above. We are the ball: one straight
// drop through the rim and down the net, ending with the net's bottom opening as the ring for the golf hole.
import { enterScene } from "./_sports.mjs";
import { installRing, N, DARK } from "./_ring.mjs";
export default {
  id: "r4",
  frames: N,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); await page.evaluate(installRing); await page.evaluate((d) => { window.__dark = d; }, DARK); },
  pageSetup: async () => {
    __film.run(30, 1000 / 60);
    const T = await __ring.three(), rims = [];
    __qa.scene.updateMatrixWorld(true);
    __qa.scene.traverse((o) => { if (o.isMesh && o.geometry?.type === "TorusGeometry") { const p = o.getWorldPosition(new T.Vector3()); rims.push({ o, p: p.toArray(), r: o.geometry.parameters.radius * o.getWorldScale(new T.Vector3()).x }); } });
    console.log("[film] r4 rims " + JSON.stringify(rims.map((r) => [r.p.map((v) => +v.toFixed(2)), +r.r.toFixed(3)])));
    const rim = rims.filter((r) => Math.abs(r.p[0]) < 0.01 && Math.abs(r.p[2] + 5) < 0.01).sort((a, b) => b.p[1] - a.p[1])[0];
    if (!rim) throw new Error("r4: no rim");
    window.__r4 = { rim, cover: await __ring.cover(__dark) };
    await __fix.noSlowMo?.();
  },
  frame: (t, f) => {
    const { rim, cover } = __r4;
    // Starts 2.6 m above the rim already falling at 2 m/s, gravity-like ease-in; the rim passes the lens on beat 2.
    const h = 2.6 - __ring.fall(t, 2, 4.2);
    __fx.set(__ring.cam(rim.p, h));
    cover(t < 2 / 30 - 1e-6);
    if (f % 4 === 0) console.log("[film] r4 " + f + " h " + h.toFixed(2));
  },
};
