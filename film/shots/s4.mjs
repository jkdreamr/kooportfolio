// s4: Basketball. The camera leaves the shooter's hands with the ball, closes on it along its own arc and goes through
// the rim and net behind it, then whips right. The game's own 1v1; the player is driven by the game's "perfect" bot.
import { enterScene } from "./_sports.mjs";
const N = 56; // 2 beats: the push through the rim. The other 2 beats of the s4 bar are four bounce cuts (FILM_MODE=hits).
export default {
  id: "s4",
  frames: +process.env.FILM_FRAMES || N,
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
    // The push starts 0.1 s into the flight; the bounce take starts at tip-off and runs through the dribble.
    await round(seed, (g) => g.t >= (__mode === "hits" ? 0.05 : tRel + 0.1));
    window.__s4 = { B, hist: [] };
    __s4.fix = await __fix.basketball(() => B.court, () => __s4.t ?? 0);
    await __fix.noSlowMo();
    console.log("[film] s4 ready", seed, tRel, B.court.t, B.court.ball.phase);
  },
  frame: (t, f) => {
    const S = __s4, T = 56 / 60;
    S.t = t;
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); }
    const b = S.B.court.ball, k = b.phase + (b.made ? "+" : "");
    if (k !== S.k) { S.k = k; console.log("[film] s4", f, k, S.B.court.score.join("-"), "hands apart", S.fix.hands.toFixed(2)); if (k === "flight+") S.t0 = t; }
    const m = S.fix.ball.position.toArray();
    console.log("[film] s4b " + JSON.stringify([f, k, b.holder, ...m.map((v) => +v.toFixed(2))]));
    __fix.look(m, [2.4, 0.2, 0], 45);
    // Device 15 take: one straight level line down the court at floor height, constant 0.4 m/s, lens along the line.
    // The dribble and the made ball's bounces under the hoop fall on it; sports_cut.mjs keeps only the bounces.
    if (__mode === "hits") {
      if (S.y1 < 0.6 && S.y1 <= S.y2 && m[1] > S.y1) console.log("[film] hit " + (f - 1));
      S.y2 = S.y1 ?? 9; S.y1 = m[1];
      const pos = [0.7, 0.3, 8 - 0.4 * t];
      return __fx.set({ pos, target: [pos[0], pos[1], pos[2] - 10], fov: 40, near: 0.05 });
    }
    // Device 2 take: the ball in flight, locked at 40% / 55% / 12%, heading its own line to the hoop.
    // The push (Forza 0:42.5): fixed view axis from the shooter to the hoop, 4 degrees up. The camera rides that axis
    // behind the ball and closes on it at a constant rate, so it arrives at the rim with the ball. No ease in or out.
    S.back ??= __fx.norm([m[0], 0, m[2] + 5]);
    __fx.reg(m, 0.24, [-S.back[0], 0, -S.back[2]]);
    const D = __fx.norm([-S.back[0], 0.07, -S.back[2]]);
    __fx.set(__fx.axis(m, D, 2.3 - 1.95 * (t / T), 62));
  },
};
