// s7: Golf, The Foothills, hole 1 tee. The game's own "sensible" bot plays the drive through the real meter presses;
// the shot starts on the turf behind the teed ball, and at the strike the camera leaves with the ball up its own arc.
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
    const G = (await import("/src/game/scenes/golf/store.ts")).useGolf, mp = () => G.getState().meter.phase;
    let n = 0, tries = 0;
    for (; tries < 5; tries++) {
      if (tries) { q.act("start", { course: "stanford", mode: "practice", hole: 0 }); await tick(300); __film.run(60, 1000 / 60); await tick(300); }
      q.act("auto", "sensible");
      n = 0;
      while (mp() !== "up" && n++ < 900) { __film.run(1, 1000 / 60); await tick(16); }
      while (mp() === "up" && n++ < 1800) { __film.run(1, 1000 / 60); await tick(16); }
      // Under load the bot's first press can land late and the meter runs out; that swing is not the one to film.
      if (mp() === "down") break;
      console.log("[film] s7 retry", mp());
    }
    if (mp() !== "down") throw new Error("s7: missed the downswing: " + mp());
    __film.run(38, 1000 / 60);
    // The game sizes the ball and its trail by distance from its own camera so they never vanish; measure from ours.
    const B = (await import("/src/game/scenes/golf/GolfBall.tsx")).ballView;
    ["camX", "camY", "camZ"].forEach((key, i) => Object.defineProperty(B, key, { get: () => __film.cam?.pos[i] ?? 0, set() {} }));
    window.__s7 = { q, ball, B, trail };
    console.log("[film] s7 ready", tries, n, !!ball, JSON.stringify(q.state().meter), q.state().club);
  },
  frame: (t, f) => {
    const s = __s7, T = 112 / 60, B = s.B;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase, p = [B.x, B.y, B.z];
    if (ph !== s.ph) { s.ph = ph; if (ph === "flight") s.t0 = t; console.log("[film] s7", f, ph, p.map((v) => +v.toFixed(1))); }
    // The camera flies inside the game's tracer; its newest dot would sit on the lens.
    s.trail.material.visible = false;
    s.tee ??= p;
    const at = __fx.path("s7", t, p);
    // On the turf behind the teed ball for the strike, then up the ball's own arc just behind it.
    const low = { pos: __fx.add(s.tee, [0.7, 0.45, 2.7]), target: __fx.add(s.tee, [-0.5, 1.1, -6]) };
    let cam = low;
    if (s.t0 != null) {
      const k = __fx.smooth((t - s.t0) / 0.3), d = __fx.dir("s7", p, t, [0, 0.4, -1], 0.15);
      const ride = { pos: __fx.add(__fx.sub(p, __fx.mul(d, 0.45)), [0, 0.1, 0]), target: __fx.add(p, __fx.mul(d, 12)) };
      cam = { pos: __fx.mix(low.pos, ride.pos, k), target: __fx.mix(low.target, ride.target, k) };
    }
    cam = { pos: cam.pos, target: __fx.soft("s7", cam.target, t, 0.05) };
    __film.cam = __fx.whip({ ...cam, fov: 55, near: 0.05 }, t, T, 0.3);
  },
};
