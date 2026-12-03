// w8: Gym, one bench press (56 frames at 30 fps, one bar), joined out of the football and into the golf ball by the
// barbell's plate and the bar's steel end. The player's own avatar lies on the flat bench (the gym's QA handle: start
// the station, one press = one rep; the rep is 1.5 s and starts 3 frames before the take, so the bar is on the chest on
// frame 21 and locks out on frame 42, the fourth beat). The lens stays on one straight line through the bar's end,
// 15 degrees below the bar's axis and looking up it (no turn): it opens against the plate's black rubber face, comes
// back off it to show the lifter under the gym's lights, then goes in along the bar until the sleeve's steel end is a
// pale disc where and as big as the golf ball is carried in on the frames after.
// Film-only: a round plate and sleeve over the engine's ten-sided ones (the plate turns a little on the sleeve as the
// bar moves), a warm key and a rim light (on from the first frame: the gym is lit when the lens comes off the plate).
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
    // the engine's plate: radius and thickness from its instance
    { const q = S.plates[0], sc = new T3.Vector3(), g = q.o.geometry.parameters; q.o.getMatrixAt(q.i, m4); m4.premultiply(q.o.matrixWorld).decompose(new T3.Vector3(), new T3.Quaternion(), sc); S.R = g.radiusTop * sc.x; S.H = g.height * sc.y; }
    const face = __fx.canvas(1024, 1024, (x, w, h, r) => {
      const c = w / 2, ring = (R, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.arc(c, c, R, 0, 7); x.stroke(); };
      x.fillStyle = "#0f1012"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(120,125,135,0.10)"; x.fillRect(r() * w, r() * h, 2, 2); }
      ring(c * 0.965, c * 0.05, "#8d939c"); ring(c * 0.9, 5, "#3a3e45"); ring(c * 0.52, 7, "#3a3e45"); ring(c * 0.44, 4, "#2c2f35");
      x.fillStyle = "#c9ccd2"; x.font = `bold ${c * 0.2}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
      const put = (txt, a0, R) => { const da = 0.19; [...txt].forEach((ch, i) => { const a = a0 + (i - (txt.length - 1) / 2) * da; x.save(); x.translate(c + R * Math.sin(a), c - R * Math.cos(a)); x.rotate(a); x.fillText(ch, 0, 0); x.restore(); }); };
      put("STANFORD", 0, c * 0.71); put("45 LB", Math.PI, c * 0.71);
      x.fillStyle = "#70757d"; x.fillRect(c * 0.3, c - 9, c * 0.12, 18); x.fillRect(c * 1.58, c - 9, c * 0.12, 18);
      const g = x.createRadialGradient(c, c, 0, c, c, c * 0.3); g.addColorStop(0, "#d9dce1"); g.addColorStop(0.75, "#aeb3ba"); g.addColorStop(1, "#6d727a"); x.fillStyle = g; x.beginPath(); x.arc(c, c, c * 0.3, 0, 7); x.fill();
    }, 21);
    const std = (o) => new T3.MeshStandardMaterial({ fog: false, ...o });
    S.rig = new T3.Group();
    for (const k of [0, 1]) {
      const g = new T3.Group(), rubber = std({ color: "#121316", roughness: 0.5 }), cap = std({ map: face, roughness: 0.5 });
      const pl = new T3.Mesh(new T3.CylinderGeometry(S.R * 1.03, S.R * 1.03, S.H * 1.25, 72), [rubber, cap, cap]); pl.rotation.x = Math.PI / 2;
      const steel = std({ color: "#8f949c", roughness: 0.35, metalness: 0.2 });
      const sl = new T3.Mesh(new T3.CylinderGeometry(0.03, 0.03, 0.17, 48), steel); sl.rotation.x = Math.PI / 2; sl.position.z = Math.sign(S.plates[k].p[2] + 12) * 0.07;
      const spin = new T3.Group(); spin.add(pl); g.add(spin, sl); g.userData.spin = spin; pl.frustumCulled = sl.frustumCulled = false; S.rig.add(g); S.plates[k].g = g;
    }
    __qa.scene.add(S.rig);
    // the gym's lamps: a warm key on the lifter from the lens side, a cool rim from behind the plate
    { const [px, py, pz] = S.plates[0].p, sg = Math.sign(pz + 12);
      const key = new T3.SpotLight("#ffcf9a", +(window.__w8key ?? 34), 12, 0.7, 0.6, 1.2); key.position.set(px - 1.6, py + 2.6, pz + sg * 1.4); key.target.position.set(px, py - 0.2, -12); __qa.scene.add(key, key.target);
      const rim = new T3.PointLight("#bcd4ff", +(window.__w8rim ?? 10), 6, 1.5); rim.position.set(px + 0.9, py + 0.9, pz - sg * 0.5); __qa.scene.add(rim);
      const fill = new T3.PointLight("#ffe2c0", +(window.__w8fill ?? 1.2), 5, 1.5); fill.position.set(px + 0.2, py + 0.5, pz + sg * 1.2); __qa.scene.add(fill); }
    { let n = 0; __qa.scene.traverse((o) => { if ((o.isLine || o.isLineSegments || o.isPoints) && o.visible) { n++; console.log("[film] w8 line " + o.type + " " + o.name + " " + (o.parent?.name ?? "")); o.visible = false; } }); console.log("[film] w8 lines hidden " + n); }
    console.log("[film] w8 ready " + JSON.stringify(__qa.gym.state()) + " plates " + JSON.stringify(S.plates.map((q) => q.p.map((x) => +x.toFixed(3)))) + " lights " + S.L.length);
  },
  frame: (t, f) => {
    const S = window.__w8, T = 56 / 30;
    if (!S.warm) { S.warm = 1; __film.run(1, 0.01); S.top = S.at(+(window.__w8side ?? 0)); S.sgn = Math.sign(S.top[2] + 12); }
    if (!S.rep) { S.rep = 1; __qa.gym.rep(); __film.run(6, 1000 / 60); } // the rep starts 3 frames before the take: lockout on frame 42
    // distance from the bar's end, on a log scale through three points: against the plate, back at 2 m, in at the sleeve's end
    const u = t / T, [a0, a1, a2] = [Math.log(+(window.__w8d0 ?? 0.42)), Math.log(+(window.__w8dm ?? 2.0)), Math.log(+(window.__w8d1 ?? 0.13))], um = 0.3;
    const d = Math.exp((a0 * (u - um) * (u - 1)) / um + (a1 * u * (u - 1)) / (um * (um - 1)) + (a2 * u * (u - um)) / (1 - um)), p = (+(window.__w8pitch ?? 15) * Math.PI) / 180;
    const now = S.at(+(window.__w8side ?? 0)), D = [0, Math.sin(p), -S.sgn * Math.cos(p)];
    const pos = __fx.sub([S.top[0], S.top[1] + (now[1] - S.top[1]) * Math.exp(-t / 0.15), S.top[2] + S.sgn * 0.13], __fx.mul(D, d)); // the first frames ride the bar down, so the plate's face is centred as the lens comes off it
    if (Math.abs(t * 30 - Math.round(t * 30)) < 1e-3) console.log("[film] w8 " + Math.round(t * 30) + " plate " + S.at(+(window.__w8side ?? 0)).map((x) => x.toFixed(3)) + " d " + d.toFixed(3));
    if (!S.pre) { S.pre = 1; __fix.pre(() => { S.plates.forEach((q, k) => { const c = S.at(k); q.g.position.set(c[0], c[1], c[2]); q.g.userData.spin.rotation.z = 2.4 * (c[1] - S.top[1]) + 0.35 * S.t; }); }); }
    S.t = t;
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 40, near: 0.01 });
  },
};
