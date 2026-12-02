// s9: Home world stadium, the field-goal game. A real 25-yard attempt kicked through the game's QA handle (power and
// aim locked with the QA "perfect" press); the shot opens with the ball already climbing and holds low beside the
// kicker as it drops through the uprights and the game's own fireworks go off.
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
    q.act("perfect"); __film.run(20, 1000 / 60); await tick(100);
    q.act("perfect");
    let n = 0;
    while (q.state().phase !== "flight" && n++ < 300) { __film.run(1, 1000 / 60); if (n % 20 === 0) await tick(); }
    __film.run(95, 1000 / 60);
    window.__s9 = { q };
    console.log("[film] s9 ready", n, JSON.stringify(q.state()));
  },
  frame: (t, f) => {
    const s = __s9;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase;
    if (ph !== s.ph) { s.ph = ph; console.log("[film] s9", f, ph); }
    const u = Math.min(1.1, t / (111 / 60)), e = u * u * (3 - 2 * u), m = 0.5 * u + 0.5 * e;
    __film.cam = {
      pos: [2.4 - 0.5 * m, 0.55 + 0.15 * m, -5.6 - 1.6 * m],
      target: [-0.5, 4.0, -23.3],
      fov: 40,
      near: 0.1,
    };
  },
};
