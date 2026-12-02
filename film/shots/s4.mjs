// s4: Basketball. From under the rim on the blacktop: the shooter rises over the defender, the three drops through the net.
// The game's own 1v1; the player is driven by the game's "perfect" bot through the normal input path.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s4",
  frames: 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "basketball", gameId: "basketball" }),
  pageSetup: async () => {
    const B = await import("/src/game/scenes/Basketball.tsx");
    const q = __qa.games.basketball, tick = () => new Promise((r) => setTimeout(r, 30));
    // A round's dice are seeded from the clock at tip-off. Pin the clock, play rounds until one opens with a made
    // shot, then replay that same round and cut in half a second before the release.
    const realNow = Date.now;
    const round = async (seed, until) => {
      Date.now = () => seed;
      q.act("start", { mode: "1v1", rival: "classmate" });
      Date.now = realNow;
      await tick();
      q.act("auto", "perfect");
      let n = 0;
      while (!until(B.court) && n++ < 1500) { __film.run(1, 1000 / 60); if (n % 30 === 0) await tick(); }
      return B.court;
    };
    let seed = 0, tRel = 0;
    for (seed = 1; seed < 40; seed++) {
      const g = await round(seed, (g) => g.ball.phase !== "held");
      if (g.ball.phase === "flight" && g.ball.made && g.ball.shooter === 0) { tRel = g.t; break; }
    }
    await round(seed, (g) => g.t >= tRel - 0.5);
    window.__s4 = { B };
    console.log("[film] s4 ready", seed, tRel, B.court.t, B.court.ball.phase);
  },
  frame: (t, f) => {
    if (!__s4.warm) { __s4.warm = 1; __film.run(1, 0.01); }
    const b = __s4.B.court.ball, k = b.phase + (b.made ? "+" : "");
    if (k !== __s4.k) { __s4.k = k; console.log("[film] s4", f, k, __s4.B.court.score.join("-")); }
    const u = Math.min(1.1, t / (112 / 60)), e = u * u * (3 - 2 * u);
    // Slow rise and tilt toward the rim as the ball arrives.
    __film.cam = { pos: [-3.7 + 0.3 * e, 0.45 + 0.2 * e, -5.5 + 0.1 * e], target: [0.25 - 0.25 * e, 2.15 + 0.2 * e, -2.4 - 0.5 * e], fov: 50, near: 0.1 };
  },
};
