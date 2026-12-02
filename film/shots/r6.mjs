// Ring 6 (proof v2): the dark of the golf cup is the dark bottom of a red pong cup. Looking straight up its inside:
// the open rim, and above it a minimum film-only Kappa Sig room (plank ceiling, coloured party light, four faces and
// arms leaning over the rim, the thrower's hand). The ball leaves the hand, falls in and fills the lens. Cup and
// people are unlit props scaled up 60x so the lens fits inside the cup; nothing here is the real k2 room.
import { enterScene } from "./_sports.mjs";
import { installRing, DARK } from "./_ring.mjs";
export default {
  id: "r6",
  frames: 56,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); await page.evaluate(installRing); await page.evaluate((d) => { window.__dark = d; }, DARK); },
  pageSetup: async () => {
    __film.run(30, 1000 / 60);
    const T = await __ring.three(), g = new T.Group(), H = 3.6, RT = 1.5, RB = 1.0, dark = new T.Color(__dark), red = new T.Color("#d0161e");
    const mat = (c, side = T.DoubleSide) => new T.MeshBasicMaterial({ color: c, side, fog: false, toneMapped: false });
    const box = (w, h, d, c, x, y, z, parent = g) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, T.FrontSide)); o.position.set(x, y, z); parent.add(o); return o; };
    // Wall in 16 bands from the hole's dark at the bottom to lit red at the lip.
    for (let i = 0; i < 16; i++) {
      const y0 = (H * i) / 16, y1 = (H * (i + 1)) / 16, r0 = RB + ((RT - RB) * i) / 16, r1 = RB + ((RT - RB) * (i + 1)) / 16;
      const w = new T.Mesh(new T.CylinderGeometry(r1, r0, y1 - y0, 64, 1, true), mat(dark.clone().lerp(red, Math.pow((i + 0.5) / 16, 1.6))));
      w.position.y = (y0 + y1) / 2; g.add(w);
    }
    const lip = new T.Mesh(new T.TorusGeometry(RT, 0.07, 8, 64), mat("#f2efe6")); lip.rotation.x = Math.PI / 2; lip.position.y = H; g.add(lip);
    // The room above: ceiling with beams, a party light, a string of bulbs.
    box(60, 0.4, 60, "#3a2a22", 0, H + 16, 0);
    for (let i = -3; i <= 3; i++) box(60, 0.8, 1.2, "#261a15", 0, H + 15.5, i * 7);
    const lamp = new T.Mesh(new T.SphereGeometry(1.6, 24, 12), mat("#ff4fd0")); lamp.position.set(2.2, H + 13.5, -3.5); g.add(lamp);
    const glow = new T.Mesh(new T.CircleGeometry(9, 48), new T.MeshBasicMaterial({ color: "#7a2cff", transparent: true, opacity: 0.35, side: T.DoubleSide, fog: false, toneMapped: false })); glow.rotation.x = Math.PI / 2; glow.position.set(2.2, H + 15.1, -3.5); g.add(glow);
    ["#35e0ff", "#ffd23a", "#ff5a3a", "#6bff7a", "#35e0ff", "#ffd23a"].forEach((c, i) => { const b = new T.Mesh(new T.SphereGeometry(0.45, 12, 8), mat(c)); b.position.set(-9 + i * 3.6, H + 14.6, 6 - i * 0.8); g.add(b); });
    // Four blocky people leaning in over the rim: head, hair, eyes, shoulders, one arm each reaching to the lip.
    const people = [[0.4, "#e8b890", "#3b2416", "#b8242c"], [1.9, "#c98a5e", "#161616", "#2c5fb8"], [3.4, "#f0c8a0", "#c9a23a", "#2e8a4a"], [4.9, "#a86a44", "#5a2c12", "#e0e0e0"]];
    const hands = [];
    people.forEach(([a, skin, hair, shirt], i) => {
      const p = new T.Group(), R = 2.5;
      p.position.set(Math.cos(a) * R, H + 3.2, Math.sin(a) * R); p.rotation.y = -a + Math.PI / 2; g.add(p);
      box(1.9, 1.9, 1.9, skin, 0, 0, 0, p); box(2.05, 0.7, 2.05, hair, 0, 1.1, 0.05, p); box(2.05, 1.5, 0.5, hair, 0, 0.5, -0.9, p);
      box(0.28, 0.28, 0.1, "#141414", -0.45, -0.75, 0.6, p); box(0.28, 0.28, 0.1, "#141414", 0.45, -0.75, 0.6, p); box(0.6, 0.12, 0.1, "#7a2a2a", 0, -0.96, 0.25, p);
      box(3.4, 1.6, 1.6, shirt, 0, 1.2, -1.8, p);
      const arm = box(0.6, 0.6, 2.6, shirt, i % 2 ? 1.5 : -1.5, -1.3, 0.2, p); arm.rotation.x = 0.5;
      const hand = box(0.7, 0.7, 0.7, skin, i % 2 ? 1.5 : -1.5, -2.2, 1.5, p); hands.push(hand);
    });
    // The thrower's hand, over the middle of the cup, and the ball.
    const hand = box(1.3, 0.5, 1.5, "#e8b890", 0.25, H + 5.4, 0.35); box(0.4, 0.5, 1.0, "#e8b890", -0.55, H + 5.4, 0.9); box(1.0, 0.9, 5, "#e8b890", 0.3, H + 5.6, 3.2);
    const ball = new T.Mesh(new T.SphereGeometry(0.5, 32, 16), mat("#f6f2e8", T.FrontSide)); g.add(ball);
    g.position.set(0, 40, 40); __qa.scene.add(g);
    __film.cam = { pos: [0, 40.15, 40], target: [0, 50, 39.99], fov: 62, near: 0.01 };
    for (let n = 0; n < 3; n++) __film.frame(0, 0, 1000 / 60);
    await __film.grab(); // the first read-back after the freeze is blank
    window.__r6 = { c: [0, 40, 40], H, ball, hand, lamp, glow };
  },
  frame: (t, f) => {
    const { c, H, ball, lamp, glow } = __r6, T = 56 / 60;
    // The lens rises from the cup's dark floor with one ease-in. The ball sits under the hand for the first 6 frames
    // at 30 fps, is let go, and falls to meet the lens, filling it on the last 2 frames.
    const up = 0.15 + __ring.fall(t, 1.2, 4.2), t0 = 6 / 30, tEnd = T - 2 / 30;
    const held = H + 4.6, meet = up + 0.56;
    const k = Math.min(1, Math.max(0, (t - t0) / (tEnd - t0)));
    ball.position.set(0, t < t0 ? held : Math.max(meet, held - (held - (0.15 + __ring.fall(tEnd, 1.2, 4.2) + 0.56)) * k * k), 0);
    // party light changes colour on the half beat
    const cols = ["#ff4fd0", "#35e0ff", "#ffd23a", "#6bff7a"], ci = Math.floor(t / (7 / 30)) % 4;
    lamp.material.color.set(cols[ci]); glow.material.color.set(cols[ci]);
    __fx.set(__ring.cam([c[0], c[1], c[2]], -up, 1, 62));
    if (f % 8 === 0) console.log("[film] r6 " + f + " up " + up.toFixed(2) + " ball " + ball.position.y.toFixed(2));
  },
};
