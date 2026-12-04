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
  frames: +process.env.FILM_FRAMES || 112,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); },
  pageSetup: async () => {
    const B = await import("/src/game/scenes/Basketball.tsx");
    const q = __qa.games.basketball, tick = () => new Promise((r) => setTimeout(r, 30));
    const realNow = Date.now;
    const round = async (seed, until, align) => {
      Date.now = () => seed; q.act("start", { mode: "1v1", rival: "classmate" }); Date.now = realNow;
      await tick(); q.act("auto", "perfect");
      // Determinism pin (4K master): the game's 60 Hz step runs off a time remainder that differs run to run. Find the step
      // boundary (0.25 ms film steps until a step lands) and leave the remainder 14.4 ms past it, where the approved take's
      // steps fall (sub-frame 0 of every even frame).
      if (align) { const t0 = B.court.t; let a = 0; for (; a < 400 && B.court.t === t0; a++) __film.run(1, 0.25); __film.run(1, 14.4); console.log("[film] r7 phase after " + a + " t " + t0.toFixed(4) + " -> " + B.court.t.toFixed(4)); }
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
    await round(seed, (g) => g.t >= tDead - 2.5 / 60, true);   // two steps before the ball meets the rim: the take ends before it lands
    const fix = await __fix.basketball(() => B.court, () => __r7.t ?? 0);
    const m = fix.ball.position.toArray(), back = __fx.norm([m[0], 0, m[2] + 5]);
    window.__r7 = { B, fix, back, t: 0 };
    await __fx.T3(); console.log("[film] r7 sky " + __fx.sky(0.55));
    const { gameClock } = await import("/src/game/scenes/juice/juice.ts");
    const K = +(window.__r7k ?? 0.25); window.__r7.K = K;
    Object.defineProperty(gameClock, "scale", { get: () => K });
    gameClock.scaled = (dt) => dt * K;
    console.log("[film] r7 ready seed " + seed + " tRel " + tRel.toFixed(2) + " ball " + JSON.stringify(m.map((v) => +v.toFixed(2))));
  },
  frame: (t, f, fps) => {
    const S = __r7, TR = 112 / 60, b = S.fix.ball, V = b.position.constructor;
    S.t = t; S.tt = t; const K = S.K;
    if (!S.br) { S.br = 0.19; b.traverse((m) => { if (m.geometry?.type === "SphereGeometry") S.br = Math.max(S.br, m.geometry.parameters.radius * m.getWorldScale(new V()).x); }); S.p0 = b.getWorldPosition(new V()).toArray(); { const ws = b.getWorldScale(new V()).x || 1; S.own = []; b.traverse((m) => { if (m.isMesh) S.own.push(m); }); S.skin = __fx.basketball((S.br * 1.01) / ws); S.skin.material.transparent = true; b.add(S.skin); } /* film-only skin: orange pebbled ball with thin seams, lit */ console.log("[film] r7 ball r " + S.br + " court " + JSON.stringify(S.B.court, (k, v) => (typeof v === "number" ? +v.toFixed(2) : v)).slice(0, 900)); }
    // The game steps at 60 Hz; at quarter speed that is one step every second film frame, so the ball is drawn half a
    // step ahead on the frames between steps (plain render interpolation), and it moves every frame.
    S.f = f;
    if (!S.hook) { S.hook = 1; S.ys = []; __fix.pre(() => {
      const y = S.B.court.ball.y, n = S.ys.length;
      S.k0 ??= b.children.map((c) => c.position.clone());
      // The game steps at 60 Hz of its own (quarter-speed) clock: one step every P seconds of film. Between steps the
      // ball is drawn ahead of its last step by its own velocity and acceleration, at the film (sub-frame) time.
      const P = 1 / (60 * K);
      if (S.lastT !== S.tt) {
        S.lastT = S.tt;
        if (!n || Math.abs(y - S.ys[n - 1]) > 1e-6) { S.ys.push(y); S.t0 = Math.min(S.t0 ?? 1e9, S.tt - S.ys.length * P); }
        const m = S.ys.length, tau = Math.max(0, Math.min(1.5 / 60, (S.tt - (S.t0 + m * P)) * K));
        const d1 = m > 1 ? (S.ys[m - 1] - S.ys[m - 2]) * 60 : S.B.court.ball.vy || 0, d2 = m > 2 ? (S.ys[m - 1] - 2 * S.ys[m - 2] + S.ys[m - 3]) * 3600 : 0;
        S.half = (d1 + d2 / 120) * tau + 0.5 * d2 * tau * tau;
      }
      const q = b.getWorldQuaternion(b.quaternion.clone()).invert(), o = new V(0, S.half / (b.getWorldScale(new V()).y || 1), 0).applyQuaternion(q);
      b.children.forEach((c, i) => c.position.copy(S.k0[i]).add(o)); b.updateMatrixWorld(true);
      const bp = b.getWorldPosition(new V()).toArray(); bp[1] += S.half; const top = bp[1] - S.br - 0.07;
      S.y0 ??= top;
      // The lens starts against the underside of the ball and falls with it for 2 frames (the ball covers the lens),
      // then falls away from it at a constant acceleration, so the rim, net and sky grow in around the ball; it comes
      // to rest above the blacktop without a step in speed, and the ball falls on through the net onto it.
      const YE = +(window.__r7ye ?? 0.40), i = Math.max(0, S.tt * 30 - 1), g = top - 0.04 * i - 0.0019 * i * i - YE, M = 0.25;
      S.y = Math.min(S.y ?? 9, top, YE + (g > M ? g : M * Math.exp(g / M - 1)));
      const pos = [bp[0], S.y, bp[2]];
      __film.cam = { pos, target: [pos[0], pos[1] + 10, pos[2] - 0.02], fov: 55, near: 0.02, roll: 0 };
      // The ball turns as it falls; close over the lens it shades the lens (down to the dark the take opens and ends on).
      S.skin.rotation.set(1.1 - 2.2 * S.tt, 0.5, 0.4); { const w = Math.min(1, Math.max(0, 1 - (bp[1] - S.br - S.y) / 0.45)) ** 1.5; S.skin.material.color.setRGB(1 - 0.97 * w, 1 - 0.98 * w, 1 - 0.3 * w); const late = (S.away ||= w < 0.3); S.skin.material.opacity = late ? 1 - Math.min(1, Math.max(0, (w - 0.55) / 0.3)) : 1; for (const m of S.own) m.visible = late && w > 0.55; /* against the lens the skin has gone: the take ends on the engine's own ball, as before */ }
      S.log = S.f + " " + S.y.toFixed(3) + " ball " + bp[1].toFixed(3) + " sim " + y.toFixed(4) + " n " + S.ys.length + " t " + S.B.court.t.toFixed(4);
    }); }
    __fx.set({ pos: [0, S.y ?? 2.5, -5], target: [0, 12, -5.02], fov: 55, near: 0.02 });
    if (!S.net) __qa.scene.traverse((o) => { if (o.isGroup && Math.abs(o.position.y - 3.04) < 1e-3 && Math.abs(o.position.z + 5) < 1e-3 && o.position.x === 0) S.net = o; });
    console.log("[film] r7 " + S.log + " net " + (S.net ? S.net.scale.y.toFixed(3) : "none"));
  },
};
