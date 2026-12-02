// Ring 6 (proof): out of the dark into a red pong cup, looking straight up its inside at the open rim, the ball
// arriving. Film-only cup and ball props (scaled up so the lens fits inside), standing in the Stanford air.
import { enterScene } from "./_sports.mjs";
import { installRing, N, DARK } from "./_ring.mjs";
export default {
  id: "r6",
  frames: N,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); await page.evaluate(installRing); await page.evaluate((d) => { window.__dark = d; }, DARK); },
  pageSetup: async () => {
    __film.run(30, 1000 / 60);
    const T = await __ring.three(), g = new T.Group(), H = 8, RT = 1.5, RB = 1.0;
    const mat = (c, side = T.DoubleSide) => new T.MeshBasicMaterial({ color: c, side, fog: false, toneMapped: false });
    // Wall in 6 bands, darker toward the bottom, so the inside reads as a lit red cup without scene lights.
    for (let i = 0; i < 6; i++) {
      const y0 = (H * i) / 6, y1 = (H * (i + 1)) / 6, r0 = RB + ((RT - RB) * i) / 6, r1 = RB + ((RT - RB) * (i + 1)) / 6;
      const w = new T.Mesh(new T.CylinderGeometry(r1, r0, y1 - y0, 64, 1, true), mat(new T.Color("#c8141c").multiplyScalar(0.35 + 0.13 * i)));
      w.position.y = (y0 + y1) / 2; g.add(w);
    }
    const lip = new T.Mesh(new T.TorusGeometry(RT, 0.06, 8, 64), mat("#f2efe6")); lip.rotation.x = Math.PI / 2; lip.position.y = H; g.add(lip);
    const floor = new T.Mesh(new T.CircleGeometry(RB, 48), mat(__dark)); floor.rotation.x = -Math.PI / 2; g.add(floor);
    const ball = new T.Mesh(new T.SphereGeometry(0.5, 32, 16), mat("#f6f2e8", T.FrontSide)); g.add(ball);
    g.position.set(0, 30, 30); __qa.scene.add(g);
    window.__r6 = { c: [0, 30, 30], H, RT, ball, cover: await __ring.cover(__dark) };
  },
  frame: (t, f) => {
    const { c, H, ball, cover } = __r6, T = 56 / 60;
    // The lens rises from the cup floor at the speed it came in with (one ease-in); the ball falls to meet it and
    // fills the lens on the last 2 frames.
    const v0 = +(window.__v0 ?? 5.9), up = 0.2 + __ring.fall(t, v0, 4.2);
    const gap = Math.max(0.56, 0.56 + 9 * (T - 2 / 30 - t)); // ball centre above the lens
    ball.position.set(0, up + gap, 0);
    __fx.set(__ring.cam([c[0], c[1], c[2]], -up, 1));
    cover(t < 2 / 30 - 1e-6);
    if (f % 4 === 0) console.log("[film] r6 " + f + " up " + up.toFixed(2) + " gap " + gap.toFixed(2));
  },
};
