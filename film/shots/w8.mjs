// w8: Gym, one bench press (56 frames at 30 fps, one bar), joined out of the football and into the golf ball by the
// barbell's plate seen end-on. The player's own avatar lies on the flat bench (the gym's QA handle: start the station,
// one press = one rep; the rep is 1.5 s and starts 3 frames before the take, so the bar is on the chest on frame 21
// and locks out on frame 42, the fourth beat). The lens is on one straight line through the plate, 15 degrees below
// the bar's axis and looking up it at the bar's end, and only travels forward along that line (no turn): on frame 0 the plate hangs
// against the evening sky where and as big as the football was on the frame before, it dips and comes back up with
// the rep, and the take ends with the dark plate over most of the frame and the bar's steel end where and as big as
// the golf ball is on the frame after.
import { enterScene } from "./_sports.mjs";
export default {
  id: "w8",
  frames: +process.env.FILM_FRAMES || 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "gym" }),
  pageSetup: async () => {
    const M = await import("/src/game/world/PlayerMarker.tsx");
    M.PLAYER_MARKER_MATERIALS.forEach((m) => { m.visible = false; });
    const T3 = await __fx.T3(), tick = (ms = 200) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 100 && !__qa.gym; i++) await tick();
    __qa.gym.start("flatbench", "bench-press");
    await tick(); __film.run(30, 1000 / 60); await tick();
    __qa.gym.rep(); __film.run(100, 1000 / 60); await tick(30); __film.run(30, 1000 / 60);
    // the bar's two plates: the cylinder instances either side of the bench, 0.6 m out along the bar
    const S = (window.__w8 = { plates: [], L: [] }), m4 = new T3.Matrix4(), v = new T3.Vector3();
    __qa.scene.traverse((o) => {
      if (o.isLight) { o.userData.i0 ??= o.intensity; S.L.push(o); }
      if (!o.isInstancedMesh || o.geometry?.type !== "CylinderGeometry") return;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); if (Math.abs(v.x + 3.4) < 0.7 && Math.abs(Math.abs(v.z + 12) - 0.6) < 0.12 && v.y > 0.55 && v.y < 1.2) S.plates.push({ o, i, p: v.toArray() }); }
    });
    S.at = (k) => { const q = S.plates[k]; q.o.getMatrixAt(q.i, m4); return v.setFromMatrixPosition(m4).applyMatrix4(q.o.matrixWorld).toArray(); };
    console.log("[film] w8 ready " + JSON.stringify(__qa.gym.state()) + " plates " + JSON.stringify(S.plates.map((q) => q.p.map((x) => +x.toFixed(3)))) + " lights " + S.L.length);
  },
  frame: (t, f) => {
    const S = window.__w8, T = 56 / 30;
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); S.top = S.at(+(window.__w8side ?? 0)); S.sgn = Math.sign(S.top[2] + 12); }
    if (!S.rep) { S.rep = 1; __qa.gym.rep(); __film.run(6, 1000 / 60); } // the rep starts 3 frames before the take: lockout on frame 42
    const d0 = +(window.__w8d0 ?? 2.37), d1 = +(window.__w8d1 ?? 0.36) /* from the bar's end, 0.13 outside the plate */, d = d0 * (d1 / d0) ** (t / T), p = (+(window.__w8pitch ?? 15) * Math.PI) / 180;
    const D = [0, Math.sin(p), -S.sgn * Math.cos(p)], pos = __fx.sub([S.top[0], S.top[1] - 0.05 * (1 - t / T) ** 2, S.top[2] + S.sgn * 0.13], __fx.mul(D, d)); // frame 0: the plate where the football was (15 px above centre)
    if (Math.abs(t * 30 - Math.round(t * 30)) < 1e-3) console.log("[film] w8 " + Math.round(t * 30) + " plate " + S.at(+(window.__w8side ?? 0)).map((x) => x.toFixed(3)) + " d " + d.toFixed(3));
    S.k = f < 14 ? 0.35 : f < 42 ? 0.7 : 1; // the gym's lights step up on beat 2 and on the lockout (whole frames, never inside a blur)
    if (!S.pre) { S.pre = 1; __fix.pre(() => { for (const o of S.L) o.intensity = o.userData.i0 * S.k; }); }
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 40, near: 0.01 });
  },
};
