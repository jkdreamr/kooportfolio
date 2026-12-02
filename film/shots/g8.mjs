// g8: Golf, the last picture of the sports sequence. The game's own "sensible" bot plays The Foothills until it has a
// putt that drops; the take is the end of that putt seen from straight above the real hole on the real green, the
// lens falling after the ball into the cup until the cup's dark fills the frame (last 2 frames). It opens with the cup's white ring at 70% of the frame height,
// centred: the same place and size as the basketball rim on the last frame of r45, so the two join by a straight cut.
// Film-only: the flagstick (it would stand through the lens) and the putting-line dots (gameplay UI) are not drawn.
import { enterScene } from "./_sports.mjs";
export default {
  id: "g8",
  frames: +process.env.FILM_FRAMES || 56,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "golf", gameId: "golf" }),
  pageSetup: async () => {
    const q = __qa.games.golf, tick = (ms = 16) => new Promise((r) => setTimeout(r, ms));
    const G = (await import("/src/game/scenes/golf/store.ts")).useGolf;
    const start = async () => { q.act("start", { course: "stanford", mode: "practice", hole: 0 }); await tick(300); __film.run(60, 1000 / 60); await tick(300); q.act("auto", "sensible"); };
    await start();
    let n = 0, res = null, from = null;
    for (; n < 9000; n++) {
      const r = G.getState().round;
      if (!r || r.phase === "done") { await start(); continue; }
      const pl = r.players[r.turn], green = pl?.lie?.surface === "green";
      q.act("speed", r.phase === "address" && green ? 1 : r.phase === "flight" && r.last?.record.input.club === "P" ? 1 : 8);
      if (r.phase === "flight" && r.last?.record.input.club === "P" && r.last.result.outcome === "holed" && r.last.result.duration > 0.8) { res = r.last.result; from = r.last.record.from; break; }
      __film.run(1, 1000 / 60); await tick();
    }
    if (!res) throw new Error("g8: no holed putt in " + n + " steps");
    // Start the take 0.55 s before the ball drops.
    let k = 0;
    for (; k < Math.round((res.duration - 0.55) * 60); k++) { __film.run(1, 1000 / 60); if (k % 4 === 0) await tick(); }
    let ring = null, trail = null;
    __qa.scene.traverse((o) => { if (o.isMesh && o.geometry?.type === "RingGeometry" && Math.abs(o.geometry.parameters.outerRadius - 0.16) < 1e-3) ring = o; if (o.isInstancedMesh && o.material.color?.getHexString() === "fff6d8") trail = o; });
    if (!ring || !trail) throw new Error("g8: cup ring or ball group not found");
    const V = ring.position.constructor, pin = ring.getWorldPosition(new V()).toArray();
    const hidden = [];
    trail.parent.children.forEach((o) => { if (o.isInstancedMesh || (o.type === "Group" && o.children.some((c) => c.geometry?.type === "CylinderGeometry"))) hidden.push(o); });
    __fix.pre(() => { for (const o of hidden) o.visible = false; });
    // The game sizes the ball by distance from its own camera; measure from ours.
    const B = (await import("/src/game/scenes/golf/GolfBall.tsx")).ballView;
    ["camX", "camY", "camZ"].forEach((key, i) => Object.defineProperty(B, key, { get: () => __film.cam?.pos[i] ?? 0, set() {} }));
    console.log("[film] g8 dusk " + JSON.stringify(await __fix.golfDusk(17.5)));
    const h = __fx.norm([pin[0] - from.x, 0, pin[2] - from.z]);
    window.__g8 = { q, B, pin, h, dur: res.duration, k };
    console.log("[film] g8 ready steps " + n + " putt " + res.duration.toFixed(2) + "s skipped " + k + " pin " + JSON.stringify(pin.map((v) => +v.toFixed(2))) + " hidden " + hidden.length + " hole " + q.state().hole);
  },
  frame: (t, f) => {
    const s = __g8, T = 56 / 60, B = s.B;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    // Straight down over the cup. The lens falls after the ball in one accelerating drop and goes into the hole: the
    // drop lasts to the last frame, so no two frames are the same: the real cup's dark closes over the lens on the last 2 (the join into Ksig).
    const TD = 27 / 30, y = s.pin[1] + 0.88 * (0.074 / 0.88) ** Math.min(1, t / TD) /* one constant-rate push in: the cup grows by the same factor every frame */, pos = [s.pin[0], y, s.pin[2]], p = -89.9 * (Math.PI / 180);
    const D = [s.h[0] * Math.cos(p), Math.sin(p), s.h[2] * Math.cos(p)];
    __fix.look(s.pin, [-s.h[0] * 0.6, 0.35, -s.h[2] * 0.6], 40);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.005 });
    if (f % 4 === 0) console.log("[film] g8 " + f + " " + s.q.state().phase + " cam y " + (y - s.pin[1]).toFixed(2) + " ball d " + Math.hypot(B.x - s.pin[0], B.z - s.pin[2]).toFixed(2) + " vis " + B.visible);
  },
};
