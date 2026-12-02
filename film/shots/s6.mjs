// s6: Badminton. A real rally between the game's two bots (local versus match, QA "auto2"): the shuttle drops out of the
// lights, the near player hits it back over the net. The floor aim rings (landing and reach cues, gameplay UI) are hidden.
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
    __film.run(22, 1000 / 60);
    window.__s6 = { V };
    console.log("[film] s6 ready", S.useVs.getState().phase, n, JSON.stringify(V.qa.state()));
  },
  frame: (t, f) => {
    if (!__s6.warm) { __s6.warm = 1; __film.run(1, 0.01); }
    const s = __s6.V.qa.state(), k = s.phase + s.lastHit + s.score;
    if (k !== __s6.k) { __s6.k = k; console.log("[film] s6", f, k); }
    const u = Math.min(1.1, t / (111 / 60)), e = u * u * (3 - 2 * u), m = 0.5 * u + 0.5 * e;
    __film.cam = { pos: [7.6 - 1.4 * m, 0.7 + 0.25 * m, 9.6 - 1.4 * m], target: [-0.8, 2.3, -3], fov: 40, near: 0.1 };
  },
};
