// s6: Badminton. A real rally between the game's two bots (local versus match, QA "auto2"): the camera flies beside
// the shuttle across the net, then whips right. The floor aim rings (landing and reach cues, gameplay UI) are hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s6",
  frames: 111,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "badminton" }),
  pageSetup: async () => {
    const L = await import("/src/game/core/launchers.ts"), V = await import("/src/game/versus/index.ts");
    const S = await import("/src/game/versus/store.ts");
    const tick = (ms = 120) => new Promise((r) => setTimeout(r, ms));
    const key = (t, c) => document.body.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
    L.launchersFor("badminton").find((l) => l.id === "badminton-2p").start();
    for (let i = 0; i < 40 && S.useVs.getState().phase !== "card"; i++) { __film.run(4); await tick(); }
    // Both players hold their ready key on the setup card, then the countdown runs.
    const keys = ["Space", "Enter", "KeyF", "Slash"];
    keys.forEach((c) => key("keydown", c));
    for (let i = 0; i < 40 && S.useVs.getState().phase === "card"; i++) { __film.run(8); await tick(); }
    keys.forEach((c) => key("keyup", c));
    for (let i = 0; i < 60 && S.useVs.getState().phase !== "play"; i++) { __film.run(8); await tick(); }
    for (let i = 0; i < 60 && !V.qa.state(); i++) { __film.run(4); await tick(); }
    console.log("[film] s6 phase", S.useVs.getState().phase, !!V.qa.state());
    V.qa.act("auto2", [true, true]);
    __qa.scene.traverse((o) => {
      // The walk-up marker rings on the floor at the court's entry spot.
      if (o.isMesh && o.geometry.type === "TorusGeometry" && o.material.color?.getHexString() === "e8c26e" && o.position.y < 0.5) o.visible = false;
      if (!o.isInstancedMesh || !o.geometry.getAttribute("aMark")) return;
      const zero = o.matrix.clone().makeScale(0, 0, 0), put = o.setMatrixAt.bind(o);
      o.setMatrixAt = (i, m) => put(i, i >= 1 && i <= 4 ? zero : m);
      console.log("[film] s6 marks", o.count);
    });
    // Let the rally settle, then start just after the far player's third hit.
    let hits = 0, last = "", n = 0;
    while (hits < 6 && n++ < 3000) {
      __film.run(1, 1000 / 60);
      const s = V.qa.state();
      if (s.lastHit !== last) { last = s.lastHit; hits++; }
      if (n % 40 === 0) await tick(20);
    }
    // Run on to just before the near player's next hit: the shot travels with that return.
    last = V.qa.state().lastHit; n = 0;
    const tape = [];
    while (V.qa.state().lastHit === last && n++ < 600) { __film.run(1, 1000 / 60); tape.push(1); if (n % 20 === 0) await tick(20); }
    console.log("[film] s6 gap", n, last);
    // Find the shuttle: the single-child group that moves fastest.
    const groups = [];
    __qa.scene.traverse((o) => { if (o.isGroup && o.children.length === 1) groups.push([o, o.position.clone()]); });
    __film.run(2, 1000 / 60);
    const shuttle = groups.map(([o, p0]) => [o, o.position.distanceTo(p0)]).sort((a, b) => b[1] - a[1])[0];
    window.__s6 = { V, shuttle: shuttle[0] };
    __s6.fix = __fix.badminton(shuttle[0], () => V.qa.state().lastHit, () => __s6.t ?? 0, 1.4);
    await __fix.noSlowMo();
    console.log("[film] s6 ready", S.useVs.getState().phase, n, shuttle[1].toFixed(2), shuttle[0].position.toArray().map((v) => +v.toFixed(1)), JSON.stringify(V.qa.state()).slice(0, 160));
  },
  frame: (t, f) => {
    const S = __s6, T = 111 / 60;
    S.t = t + 1; // the fix's clock: the frame about to be simulated and drawn
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); }
    const s = S.V.qa.state(), k = s.phase + s.lastHit + s.score, p = S.shuttle.position.toArray();
    console.log("[film] s6d", f, S.fix.players.map((p) => p.gap.toFixed(2) + "/" + p.u.toFixed(2)).join(" "), s.lastHit);
    if (k !== S.k) { S.k = k; console.log("[film] s6", f, k, p.map((v) => +v.toFixed(1))); }
    // Fly with the shuttle across the net on a fixed view axis, closing on it. When the far player hits it back the
    // camera does not turn round: it coasts on along its own line, down past him.
    const D = __fx.norm([-3.2, -1.2, -4.6]), e = __fx.smooth(t / T);
    if (S.k0 == null) S.k0 = k;
    let pos = __fx.axis(__fx.soft("s6p", p, t, 0.04), D, 3.6 - 1.6 * e, 55).pos;
    if (k !== S.k0) {
      const tr = __fx.track("s6", pos, S.tl ?? t); S.out ??= { t: tr.t, p: tr.p, v: tr.v };
      pos = __fx.coast(S.out, [S.out.v[0], Math.min(S.out.v[1], -3), S.out.v[2]], t, 0.3);
    } else { __fx.track("s6", pos, t); S.tl = t; }
    __fix.look(p, [2.8, 0.2, 0.6], 50);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.05 });
  },
};
