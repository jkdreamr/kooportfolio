// s7: Golf, The Foothills, hole 1 tee. The game's own "sensible" bot plays the drive through the real meter presses;
// the shot starts at the top of the backswing, strikes, and follows the ball out over the fairway.
// Golden-hour light is the course's own tee-sheet option (17.6). The aim preview dots and rings (gameplay UI) are hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s7",
  frames: 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "golf", gameId: "golf" }),
  pageSetup: async () => {
    const q = __qa.games.golf, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    q.act("start", { course: "stanford", mode: "practice", hole: 0 });
    await tick(300);
    __qa.daylightClock.heldBy = "golf";
    __qa.daylightClock.hour = 17.6;
    __film.run(60, 1000 / 60); await tick(300);
    let trail = null;
    __qa.scene.traverse((o) => { if (o.isInstancedMesh && o.material.color?.getHexString() === "fff6d8") trail = o; });
    const ball = trail.parent.children.find((o) => o.isMesh && !o.isInstancedMesh && o.material.color?.getHexString() === "f8f8f4");
    trail.parent.children.forEach((o) => { if (o.isInstancedMesh && o !== trail) o.visible = false; });
    // The bot skips the opening flyover itself, addresses the ball and swings. QA state follows React, so yield every
    // frame or the downswing is missed.
    q.act("auto", "sensible");
    let n = 0;
    while (q.state().meter.phase !== "down" && n++ < 600) { __film.run(1, 1000 / 60); await tick(8); }
    __film.run(18, 1000 / 60);
    // The game sizes the ball and its trail by distance from its own camera so they never vanish; measure from ours.
    const B = (await import("/src/game/scenes/golf/GolfBall.tsx")).ballView;
    ["camX", "camY", "camZ"].forEach((key, i) => Object.defineProperty(B, key, { get: () => __film.cam?.pos[i] ?? 0, set() {} }));
    window.__s7 = { q, ball };
    console.log("[film] s7 ready", n, !!ball, JSON.stringify(q.state().meter), q.state().club);
  },
  frame: (t, f) => {
    const s = __s7;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase;
    if (ph !== s.ph) { s.ph = ph; if (ph === "flight") s.t0 = t; console.log("[film] s7", f, ph); }
    const u = Math.min(1.1, t / (112 / 60)), e = u * u * (3 - 2 * u), m = 0.5 * u + 0.5 * e;
    // After the strike the camera tilts up a little with the ball.
    const a = s.t0 == null ? 0 : Math.min(1, (t - s.t0) / 1.1), k = a * a * (3 - 2 * a);
    __film.cam = {
      pos: [1.15 - 0.25 * m, 4.8 + 0.05 * m, 2.9 - 0.5 * m],
      target: [-0.25, 5.3 + 1.2 * k, -6],
      fov: 45,
      near: 0.1,
    };
  },
};
