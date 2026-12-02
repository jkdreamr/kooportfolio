// Basketball on the blacktop, one continuous take. Real 1v1 play: from above and behind the shooter the camera travels
// forward down the court as he sets and releases the made three, and follows the ball in on ONE arc: the lens tips down
// at a constant rate while the camera closes with one ease-in, and ends looking straight down on the real rim from
// 2.9 m above it (rim = 70% of frame height) as the ball drops through rim and net. Yaw never changes; no roll.
// The film then match-cuts to the golf ball dropping into the real hole (g8.mjs), ring for ring.
import { enterScene } from "./_sports.mjs";
export default {
  id: "r45",
  frames: 112,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); },
  pageSetup: async () => {
    const B = await import("/src/game/scenes/Basketball.tsx");
    const q = __qa.games.basketball, tick = () => new Promise((r) => setTimeout(r, 30));
    const realNow = Date.now;
    const round = async (seed, until) => {
      Date.now = () => seed; q.act("start", { mode: "1v1", rival: "classmate" }); Date.now = realNow;
      await tick(); q.act("auto", "perfect");
      let n = 0;
      while (!until(B.court) && n++ < 1500) { __film.run(1, 1000 / 60); if (n % 30 === 0) await tick(); }
      return B.court;
    };
    let seed = 0, tRel = 0;
    for (seed = 1; seed < 40; seed++) {
      const g = await round(seed, (g) => g.ball.phase !== "held");
      if (g.ball.phase === "flight" && g.ball.made && g.ball.shooter === 0) { tRel = g.t; break; }
    }
    await round(seed, (g) => g.t >= tRel - 0.4);
    const fix = await __fix.basketball(() => B.court, () => __r45.t ?? 0);
    const m = fix.ball.position.toArray(), back = __fx.norm([m[0], 0, m[2] + 5]);
    window.__r45 = { B, fix, back, t: 0 };
    await __fix.noSlowMo?.();
    console.log("[film] r45 ready seed " + seed + " tRel " + tRel.toFixed(2) + " ball " + JSON.stringify(m.map((v) => +v.toFixed(2))));
  },
  frame: (t, f) => {
    const S = __r45, END = [0, 3.05 + 2.9, -5], TR = 112 / 60, A = 0.6, VR = 7.0, PR = 85 / TR, b = S.fix.ball;
    S.t = t;
    if (!S.br) { S.br = 0.19; b.traverse((m) => { if (m.geometry?.type === "SphereGeometry") S.br = Math.max(S.br, m.geometry.parameters.radius * m.getWorldScale(new b.position.constructor()).x); }); console.log("[film] r45 ball r " + S.br); }
    const u = Math.max(0, TR - t), d = VR * u - 0.5 * A * u * u; // distance still to go: one ease-in
    const pitch = -(90 - PR * u) * (Math.PI / 180);
    const pos = __fx.sub(END, __fx.mul([-S.back[0] * Math.cos(pitch), Math.sin(pitch), -S.back[2] * Math.cos(pitch)], d));
    const p = Math.max(pitch, -89.9 * (Math.PI / 180));
    const D = [-S.back[0] * Math.cos(p), Math.sin(p), -S.back[2] * Math.cos(p)];
    // Opens on the basketball in the shooter's hands (round-object join out of the golf ball), then pulls back off it
    // so the shooter is in frame for the release.
    __fx.join(() => ({ p: b.getWorldPosition(new b.position.constructor()).toArray(), r: S.br }), null, t, 9, 0.5); // fills the lens on frame 0, like the golf ball before it
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.02 });
    if (f % 6 === 0) console.log("[film] r45 " + f + " " + JSON.stringify(pos.map((v) => +v.toFixed(2))) + " pitch " + ((pitch * 180) / Math.PI).toFixed(1) + " ball " + JSON.stringify(b.position.toArray().map((v) => +v.toFixed(2))) + " " + S.B.court.ball.phase);
  },
};
