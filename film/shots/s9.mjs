// s9: Home world stadium, the field-goal game. A real 25-yard attempt kicked through the game's QA handle (power and
// aim locked with the QA "perfect" press). The camera flies the ball's own path just behind it, closes until the ball
// fills the lens between the uprights, then whips right.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s9",
  frames: 111,
  preroll: 0,
  setup: (page) => enterScene(page, { world: "home", scene: "stadium", gameId: "stadium" }),
  pageSetup: async () => {
    const q = __qa.games.stadium, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    q.act("start", "drive");
    await tick(300); __film.run(30, 1000 / 60); await tick(200);
    let ball = null, trail = null;
    __qa.scene.traverse((o) => {
      if (o.isGroup && Math.abs(o.position.y - 0.48) < 1e-3 && o.children.length === 1 && o.children[0].isMesh) ball = o;
      if (o.isInstancedMesh && o.count <= 12 && o.geometry.type === "SphereGeometry") trail = o;
    });
    if (!ball) throw new Error("s9: ball not found");
    q.act("perfect"); __film.run(20, 1000 / 60); await tick(100);
    q.act("perfect");
    let n = 0;
    while (q.state().phase !== "flight" && n++ < 300) { __film.run(1, 1000 / 60); if (n % 20 === 0) await tick(); }
    // The camera rides inside the game's dotted ball trail; it would sit on the lens.
    if (trail) trail.material.visible = false;
    __film.run(70, 1000 / 60);
    window.__s9 = { q, ball };
    console.log("[film] s9 ready", n, !!trail, ball.position.toArray().map((v) => +v.toFixed(1)));
  },
  frame: (t, f) => {
    const s = __s9, T = 111 / 60;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase, p = s.ball.position.toArray();
    if (ph !== s.ph) { s.ph = ph; console.log("[film] s9", f, ph); }
    if (!s.crossed && p[2] < -23.3) { s.crossed = t; console.log("[film] s9", f, "crossed", p.map((v) => +v.toFixed(1))); }
    const at = __fx.path("s9", t, p), u = __fx.smooth(t / (T - 0.25));
    // Start 5 m back and left of the line so the ball travels left to right; end on its tail.
    const lag = 0.1, back = 5 * (1 - u) + 0.45;
    const a = at(t - lag), d = __fx.norm(__fx.sub(p, at(t - 0.2)));
    let pos = s.crossed && t - s.crossed > 0.1 ? (s.hold ??= __film.cam.pos) : __fx.add(__fx.sub(a, __fx.mul(d, back)), [-1.6 * (1 - u), 0.5 * (1 - u), 0]);
    if (s.hold) s.hold = pos = __fx.add(pos, [0, 0, -0.25]);
    __film.cam = __fx.whip({ pos, target: s.hold ? [0.5, pos[1], -40] : __fx.mix([0, 4.5, -23.3], p, 0.4 + 0.6 * u), fov: 60, near: 0.05 }, t, T, 0.3);
  },
};
