// r7: Basketball as the last shot of the sports sequence (56 frames at 30 fps), one take, joined out of the golf hole.
// The golf take before it follows the putt down into the dark of the real cup. This one opens in the dark under the
// made three: the lens is against the underside of the real basketball as it comes through the real rim, looking
// straight up. The lens keeps going down (same direction as the dive into the cup), faster than the ball, so the ball
// shrinks and the rim, net, backboard and dusk sky open around it; the lens settles just above the blacktop and the
// ball falls on through the net toward it and covers it again for the last frames. The game clock runs slow (the
// game's own made-basket slow motion, held at one constant rate) so the drop lasts the shot.
// Pitch, yaw and roll never change (straight up); travel one way only (down).
import { enterScene } from "./_sports.mjs";
export default {
  id: "r7",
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
    const tDead = (await round(seed, (g) => g.ball.phase === "dead")).t;
    await round(seed, (g) => g.t >= tDead - 2.5 / 60);   // two steps before the ball meets the rim: the take ends before it lands
    const fix = await __fix.basketball(() => B.court, () => __r7.t ?? 0);
    const m = fix.ball.position.toArray(), back = __fx.norm([m[0], 0, m[2] + 5]);
    window.__r7 = { B, fix, back, t: 0 };
    const { gameClock } = await import("/src/game/scenes/juice/juice.ts");
    const K = +(window.__r7k ?? 0.25);
    Object.defineProperty(gameClock, "scale", { get: () => K });
    gameClock.scaled = (dt) => dt * K;
    console.log("[film] r7 ready seed " + seed + " tRel " + tRel.toFixed(2) + " ball " + JSON.stringify(m.map((v) => +v.toFixed(2))));
  },
  frame: (t, f, fps) => {
    const S = __r7, TR = 112 / 60, b = S.fix.ball, V = b.position.constructor;
    S.t = t;
    if (!S.br) { S.br = 0.19; b.traverse((m) => { if (m.geometry?.type === "SphereGeometry") S.br = Math.max(S.br, m.geometry.parameters.radius * m.getWorldScale(new V()).x); }); S.p0 = b.getWorldPosition(new V()).toArray(); console.log("[film] r7 ball r " + S.br + " court " + JSON.stringify(S.B.court, (k, v) => (typeof v === "number" ? +v.toFixed(2) : v)).slice(0, 900)); }
    // The game steps at 60 Hz; at quarter speed that is one step every second film frame, so the ball is drawn half a
    // step ahead on the frames between steps (plain render interpolation), and it moves every frame.
    S.f = f;
    if (!S.hook) { S.hook = 1; S.ys = []; __fix.pre(() => {
      const y = S.B.court.ball.y, n = S.ys.length;
      S.k0 ??= b.children.map((c) => c.position.clone());
      if (S.hf !== S.f) {
        S.hf = S.f; S.half = 0;
        if (!n || Math.abs(y - S.ys[n - 1]) > 1e-6) S.ys.push(y);
        else if (n <= 2) S.half = (S.B.court.ball.vy || 0) / 120;
        else { const d1 = S.ys[n - 1] - S.ys[n - 2], d2 = d1 - (S.ys[n - 2] - S.ys[n - 3]); S.half = d1 / 2 + d2 * 0.375; }
      }
      const q = b.getWorldQuaternion(b.quaternion.clone()).invert(), o = new V(0, S.half / (b.getWorldScale(new V()).y || 1), 0).applyQuaternion(q);
      b.children.forEach((c, i) => c.position.copy(S.k0[i]).add(o)); b.updateMatrixWorld(true);
      const bp = b.getWorldPosition(new V()).toArray(); bp[1] += S.half; const top = bp[1] - S.br - 0.07;
      S.y0 ??= top;
      const YE = 0.55, u = Math.min(1, Math.max(0, (S.f - 2) / 26));
      S.y = Math.min(S.y ?? 9, top, YE + (S.y0 - YE) * (1 - u) ** 2);
      const pos = [bp[0], S.y, bp[2]];
      __film.cam = { pos, target: [pos[0], pos[1] + 10, pos[2] - 0.02], fov: 55, near: 0.02, roll: 0 };
      S.log = S.f + " " + S.y.toFixed(3) + " ball " + bp[1].toFixed(3) + " sim " + y.toFixed(4) + " n " + S.ys.length + " t " + S.B.court.t.toFixed(4);
    }); }
    __fx.set({ pos: [0, S.y ?? 2.5, -5], target: [0, 12, -5.02], fov: 55, near: 0.02 });
    console.log("[film] r7 " + S.log);
  },
};
