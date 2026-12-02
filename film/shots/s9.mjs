// s9: Home world stadium, the field-goal game. A real 25-yard attempt kicked through the game's QA handle (power and
// aim locked with the QA "perfect" press). The camera flies the ball's own path just behind it, closes until the ball
// fills the lens between the uprights. Film-only edit: the game's slow motion near the posts is switched off (it made
// the ball, and the camera riding it, stutter).
import { enterScene } from "./_sports.mjs";
export default {
  id: "s9",
  frames: 111,
  preroll: 0,
  setup: (page) => enterScene(page, { world: "home", scene: "stadium", gameId: "stadium" }),
  pageSetup: async () => {
    const q = __qa.games.stadium, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    await __fix.noSlowMo();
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
    __film.run(18, 1000 / 60);
    window.__s9 = { q, ball };
    console.log("[film] s9 ready", n, !!trail, ball.position.toArray().map((v) => +v.toFixed(1)));
  },
  frame: (t, f) => {
    const s = __s9, T = 111 / 60;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase, p = s.ball.position.toArray();
    if (ph !== s.ph) { s.ph = ph; console.log("[film] s9", f, ph); }
    if (!s.crossed && p[2] < -23.3) { s.crossed = t; console.log("[film] s9", f, "crossed", p.map((v) => +v.toFixed(1))); }
    // Fixed view axis through the uprights. The camera rides it behind the ball and closes in one ease: through the
    // posts on the ball's tail until the ball covers the lens.
    const D = __fx.norm([1.5, -0.6, -4.9]), e = __fx.smooth(t / T);
    __fx.set(__fx.axis(p, D, 5.2 - 4.85 * e, 60));
  },
};
