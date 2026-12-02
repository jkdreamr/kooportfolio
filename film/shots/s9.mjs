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
      if (o.isGroup && Math.abs(o.position.y - 0.48) < 1e-3 && o.children.length === 1 && o.children[0].isGroup && Math.abs(o.children[0].rotation.z + 0.35) < 1e-3) ball = o;
      if (o.isInstancedMesh && o.material.color?.getHexString() === "ffdfa0") trail = o;
    });
    if (!ball) throw new Error("s9: ball not found");
    q.act("perfect"); __film.run(20, 1000 / 60); await tick(100);
    q.act("perfect");
    let n = 0;
    while (q.state().phase !== "flight" && n++ < 300) { __film.run(1, 1000 / 60); if (n % 20 === 0) await tick(); }
    // The camera rides inside the game's dotted ball trail; it would sit on the lens.
    if (trail) trail.material.visible = false;
    __film.run(44, 1000 / 60);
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
    const back = 4.5 * (1 - u) + 0.42, a = at(t - 0.06);
    const ride = [a[0] - 1.5 * (1 - u), a[1] + 0.12 + 0.6 * (1 - u), a[2] + back];
    // Past the posts, let the ball go and coast on at the scoreboard.
    if (s.crossed && t - s.crossed > 0.1) { const k = __fx.track("s9", ride, s.tl ?? t); s.hold ??= { t: k.t, p: k.p, v: k.v }; }
    else { __fx.track("s9", ride, t); s.tl = t; }
    const pos = s.hold ? __fx.coast(s.hold, [0, 0, -7.5], t) : ride;
    const target = __fx.soft("s9", s.hold ? [0.5, pos[1], -40] : __fx.mix([0, 4.5, -23.3], p, 0.5 + 0.5 * u), t, 0.05);
    __film.cam = __fx.whip({ pos, target, fov: 60, near: 0.05 }, t, T, 0.3);
  },
};
