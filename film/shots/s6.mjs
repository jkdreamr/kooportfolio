// s6: Badminton. A real rally between the game's two bots (local versus match, QA "auto2"): the camera flies beside
// the shuttle across the net, then whips right. The floor aim rings (landing and reach cues, gameplay UI) are hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s6",
  frames: +process.env.FILM_FRAMES || 56,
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
    await __fx.T3(); console.log("[film] s6 sky " + __fx.sky(0.81));
    console.log("[film] s6 dim " + __fix.dim(+(window.__s6dim ?? 0.6))); // the evening's light: one constant factor, between skate and football
    // The 2-beat slide ends on the far player's return: start 34 frames into the shuttle's flight to him.
    if (__mode !== "hits") __film.run(34, 1000 / 60);
    console.log("[film] s6 ready", S.useVs.getState().phase, n, shuttle[1].toFixed(2), shuttle[0].position.toArray().map((v) => +v.toFixed(1)), JSON.stringify(V.qa.state()).slice(0, 160));
  },
  frame: (t, f, fps) => {
    const S = __s6, T = (+__frames || 56) / 60;
    S.t = t + 1; // the fix's clock: the frame about to be simulated and drawn
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); }
    const s = S.V.qa.state(), k = s.phase + s.lastHit + s.score, p = S.shuttle.position.toArray();
    if (s.lastHit !== S.lh) { if (S.lh != null) console.log("[film] hit " + f + " " + JSON.stringify(p.map((v) => +v.toFixed(2)))); S.lh = s.lastHit; }
    if (f % 10 === 0) console.log("[film] s6p " + JSON.stringify([f, ...p.map((v) => +v.toFixed(2))]));
    console.log("[film] s6d", f, S.fix.players.map((p) => p.gap.toFixed(2) + "/" + p.u.toFixed(2)).join(" "), s.lastHit);
    if (k !== S.k) { S.k = k; console.log("[film] s6", f, k, p.map((v) => +v.toFixed(1))); }
    __fix.look(p, [2.8, 0.2, 0.6], 50);
    // Device 15 take: one straight level line up the court from behind the near player at floor height, constant
    // 0.4 m/s, lens along the line and tipped up 12 degrees. sports_cut.mjs keeps only his racket hits.
    if (__mode === "hits") {
      const pos = [0.3, 0.5, 11.5 - 0.4 * t];
      return __fx.set({ pos, target: [pos[0], pos[1] + 2.1, pos[2] - 10], fov: 50, near: 0.05 });
    }
    // Device 2 take: the shuttle in flight, locked at 40% / 55% / 12%, heading down the court.
    __fx.reg(p, 0.42, [0, 0, -1]);
    // The slide (GTA VI 0:05.0): a fixed view axis across the net; the camera travels with the shuttle and closes on
    // it at a constant rate. When the far player returns it the camera does not turn round or slow: it carries on
    // along its own line at the speed it had.
    const D = __fx.norm(window.__s6d ?? [4.6, -1.0, 2.0]); // across the court from the side line: the hitter is beside the shuttle, never between it and the lens // from the far side, looking back up the court: the shuttle comes at the lens cork first
    if (S.k0 == null) S.k0 = k;
    let pos = __fx.axis(__fx.soft("s6p", p, t, 0.04), D, 3.6 - 1.4 * (t / T), 55).pos;
    if (k !== S.k0) {
      const tr = __fx.track("s6", pos, S.tl ?? t); S.out ??= { t: tr.t, p: tr.p, v: tr.v };
      pos = __fx.add(S.out.p, __fx.mul(S.out.v, t - S.out.t));
    } else { __fx.track("s6", pos, t); S.tl = t; }
    if (!S.sr) { S.sr = 0.05; S.shuttle.traverse((m) => { if (m.geometry?.type === "SphereGeometry") S.sr = m.geometry.parameters.radius * m.getWorldScale(new m.position.constructor()).x; }); console.log("[film] s6 cork r " + S.sr); }
    // In: the cork is at the skate wheel's spot and size on frame 0 and keeps growing toward the lens for 2 more frames
    // (the wheel's direction), then the lens lets it go. Out: the whole shuttle (cork and skirt, measured each frame)
    // centred at the football's spot and size.
    const fo = Math.round(t * fps), o = () => ({ p: S.shuttle.position.toArray(), r: S.sr, d: __fx.grow(t * fps, S.sr, 55) }), out = () => ({ p: S.shuttle.position.toArray(), r: S.sr, d: __fx.grow(55 - t * fps, S.sr, 55) }); // IN and OUT: the cork covers the whole frame for 3 frames (pass-through from the skate wheel, and into the football) // 54% of the frame height growing to 70%: the cork never floods the frame
    const whole = () => {
      const V = S.shuttle.position.constructor, lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9), v = new V();
      S.shuttle.updateWorldMatrix(true, true);
      S.shuttle.traverse((m) => { if (!m.isMesh) return; m.geometry.boundingBox || m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
        for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld); lo.min(v); hi.max(v); } });
      const e = hi.clone().sub(lo);
      return { p: lo.add(hi).multiplyScalar(0.5).toArray(), r: Math.max(e.x, e.y, e.z) * 0.5 * 0.91, off: [0.08, 0.1] };
    };
    if (f === 0 || fo === 55) console.log("[film] s6 whole " + JSON.stringify(whole()));
    if (!S.csk) { const T = __fx.st3(); S.shuttle.traverse((m) => { if (m.geometry?.type === "SphereGeometry" && !S.csk) { S.csk = new T.Mesh(m.geometry, new T.MeshLambertMaterial({ map: __fx.canvas(1024, 512, __fx.paint.cork, 3) })); S.csk.scale.setScalar(1.03); m.add(S.csk); } }); __fix.pre(() => { S.csk.rotation.y = -22 * (S.tt ?? 0); }); } // film-only cork surface, spinning the wheel's way
    S.tt = t;
    __fx.join(o, out, t, 50 / fps, 0.33, 0.33, 5 / fps);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.05 });
  },
};
