// s4: Basketball. The camera leaves the shooter's hands with the ball, closes on it along its own arc and goes through
// the rim and net behind it, then whips right. The game's own 1v1; the player is driven by the game's "perfect" bot.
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
    await round(seed, (g) => g.t >= tRel - 0.2);
    window.__s4 = { B, hist: [] };
    console.log("[film] s4 ready", seed, tRel, B.court.t, B.court.ball.phase);
  },
  frame: (t, f) => {
    const S = __s4, T = 112 / 60;
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); }
    const b = S.B.court.ball, k = b.phase + (b.made ? "+" : "");
    if (k !== S.k) { S.k = k; console.log("[film] s4", f, k, S.B.court.score.join("-")); if (k === "flight+") S.t0 = t; }
    const p = [b.x, b.y, b.z];
    S.hist.push([t, p]);
    // Where the ball was `lag` seconds ago: the camera flies the ball's own path.
    const at = (tt) => {
      const h = S.hist; let i = h.length - 1;
      while (i > 0 && h[i - 1][0] >= tt) i--;
      if (i === 0) return h[0][1];
      const a = h[i - 1], c = h[i], u = Math.max(0, Math.min(1, (tt - a[0]) / (c[0] - a[0] || 1)));
      return __fx.mix(a[1], c[1], u);
    };
    const hoop = [0, 3.05, -5];
    S.back ??= __fx.norm([p[0] - hoop[0], 0, p[2] - hoop[2]]);
    const u = S.t0 == null ? 0 : __fx.smooth((t - S.t0) / (b.T || 1)), off = 2.1 * (1 - u);
    const side = [-S.back[2], 0, S.back[0]];
    // Once through the net, stop following the ball and coast on down the same line.
    const ride = __fx.soft("s4p", __fx.add(__fx.add(at(t - 0.09), __fx.mul(S.back, off)), __fx.add(__fx.mul(side, -0.5 * (1 - u)), [0, 0.35 * (1 - u), 0])), t, 0.035);
    if (b.phase !== "flight" && S.t0 != null) { const k = __fx.track("s4", ride, S.tl ?? t); S.out ??= { t: k.t, p: k.p, v: k.v }; }
    else { __fx.track("s4", ride, t); S.tl = t; }
    const pos = S.out ? __fx.coast(S.out, [-S.back[0] * 1.2, -2.6, -S.back[2] * 1.2], t) : ride;
    const tgt = __fx.soft("s4", S.out ? __fx.add(pos, [-S.back[0], -1.2, -S.back[2]]) : __fx.mix(hoop, p, 0.5 + 0.5 * u), t, 0.05);
    __film.cam = __fx.whip({ pos, target: tgt, fov: 62, near: 0.05 }, t, T, 0.3);
  },
};
