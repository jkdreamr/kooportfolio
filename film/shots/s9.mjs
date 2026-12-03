// s9: Home world stadium, the field-goal game. A real 25-yard attempt kicked through the game's QA handle (power and
// aim locked with the QA "perfect" press). The camera flies the ball's own path just behind it, closes until the ball
// fills the lens between the uprights. Film-only edit: the game's slow motion near the posts is switched off (it made
// the ball, and the camera riding it, stutter).
import { enterScene } from "./_sports.mjs";
// The module renders the 2-beat finale only (game flight frames 38..93 at 60 fps). The first two beats of the s9 bar
// are object-lock fragments from other takes; film/shots/sports_cut.mjs lists the ranges.
const N = 112;
export default {
  id: "s9",
  frames: N,
  preroll: 0,
  setup: (page) => enterScene(page, { world: "home", scene: "stadium", gameId: "stadium" }),
  pageSetup: async () => {
    const COVER = "#5a3a14"; // emissive; see film/shots/_stanford_fix.mjs on film/s-stanford
    const q = __qa.games.stadium, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    await __fix.noSlowMo();
    q.act("start", "drive");
    await tick(300); __film.run(30, 1000 / 60); await tick(200);
    let ball = null, trail = null;
    __qa.scene.traverse((o) => {
      if (o.isGroup && Math.abs(o.position.y - 0.48) < 1e-3 && o.children.length === 1 && o.children[0].isGroup && Math.abs(o.children[0].rotation.z + 0.35) < 1e-3) ball = o;
      if (o.isInstancedMesh && o.material.color?.getHexString() === "ffdfa0") trail = o;
    });
    if (!ball) throw new Error("s9: ball not found");
    // Power is locked here; the kick itself (the second lock) is fired inside the take, so the kicker's leg swing and
    // the ball leaving the tee are in the shot.
    q.act("perfect"); __film.run(4, 1000 / 60); await tick(100);
    if (trail) trail.material.visible = false; // the camera rides inside the game's dotted ball trail
    const acc = [0, 0, 0], v0 = [0, 0, 0];
    // Distance from the ball's centre to its surface along a world direction (ellipsoid fitted to the mesh bounds).
    const V = ball.position.constructor, lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9), v = new V(), d = new V();
    const Q = ball.quaternion.constructor, q4 = new Q(), inner = ball.children[0];
    ball.updateWorldMatrix(true, true);
    inner.traverse((o) => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); for (const c of [o.geometry.boundingBox.min, o.geometry.boundingBox.max]) { v.copy(c).applyMatrix4(o.matrixWorld); inner.worldToLocal(v); lo.min(v); hi.max(v); } });
    const ax = hi.clone().sub(lo).multiplyScalar(0.5), ws = new V();
    inner.getWorldScale(ws); ax.multiply(ws);
    const radius = (D) => { inner.getWorldQuaternion(q4).invert(); d.set(-D[0], -D[1], -D[2]).applyQuaternion(q4); return 1 / Math.hypot(d.x / ax.x, d.y / ax.y, d.z / ax.z); };
    console.log("[film] s9 ball semi-axes", ax.toArray().map((x) => +x.toFixed(3)));
    inner.traverse((o) => { if (o.isMesh) { o.receiveShadow = false; o.material.needsUpdate = true; } }); // shadow acne on the spinning ball strobes
    const skin = [];
    inner.traverse((o) => { if (!o.isMesh) return; const flat = o.material.clone(); flat.map = null; flat.vertexColors = false; flat.color.set("#000000"); flat.emissive.set(COVER); flat.emissiveIntensity = 1; flat.envMapIntensity = 0; flat.fog = false; flat.side = 2; skin.push({ mesh: o, lit: o.material, flat }); });
    window.__s9 = { q, ball, radius, acc, v0, skin };
    console.log("[film] s9 v0", JSON.stringify([v0, acc].map((a) => a.map((x) => +x.toFixed(2)))));
    console.log("[film] s9 ready", !!trail, ball.position.toArray().map((v) => +v.toFixed(1)));
  },
  frame: (t, f, fps) => {
    const s = __s9, N = 112, T = N / 60; s.tt = t;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    // The kick: fired on take frame KICK (film 202, the half-beat). The flight is the game's own.
    const KICK = +(window.__s9k ?? 7);
    if (!s.kicked && t * fps >= KICK) { s.kicked = 1; s.q.act("perfect"); console.log("[film] s9 kick " + f); }
    const ph = s.q.state().phase, now = s.ball.position.toArray();
    // The frame hook runs before the world steps: the ball will be drawn one step further along its arc.
    const h = s.pt != null ? t - s.pt : 0, moved = s.pp && Math.hypot(...now.map((x, i) => x - s.pp[i])) > 1e-6;
    const p = moved ? now.map((x, i) => x + (x - s.pp[i]) + (i === 1 ? -9.8 * h * h : 0)) : now, vel = moved ? now.map((x, i) => (x - s.pp[i]) / h) : [0, 0, 0];
    if (moved && !s.off) { s.off = 1; console.log("[film] s9 off " + f + " " + JSON.stringify(vel.map((v) => +v.toFixed(2)))); }
    s.pp = now; s.pt = t;
    if (ph !== s.ph) { s.ph = ph; console.log("[film] s9", f, ph); }
    if (!s.crossed && p[2] < -23.3) { s.crossed = t; console.log("[film] s9", f, "crossed", p.map((v) => +v.toFixed(1))); }
    // One fixed, level view axis straight through the uprights (s10 opens level, straight ahead). The camera rides it
    // behind the ball, so its path is the ball's own arc, and closes on the ball at a constant CLOSE m/s with no ease:
    // ball 5.24 m/s + 3.96 = 9.2 m/s along the lens, the speed s10 opens at. It ends just off the leather, which covers
    // the lens for the last 2/30 s; on those frames the ball is drawn flat in the cover colour s10 opens on.
    const D = [0, 0, -1], CLOSE = 1.7, u = Math.min(1, t / T), r = s.radius(D);
    const BACK = +(window.__s9b ?? 7), dist = 0.24 + (BACK - 0.24) * Math.min(1, (T - 2 / 30 - t) / (T - 2 / 30 - KICK / fps)); // 7 m back until the kick (kicker whole in frame), then closing at a constant rate; the lens is far above his head before it reaches him // last 1/30 s: the lens is inside the ball
    const cover = false; // ring cut v3: the ball stays leather and hands to the golf ball as a disc
    for (const m of s.skin) m.mesh.material = cover ? m.flat : m.lit;
    if (u > 0.9 || f === 0) console.log("[film] s9 exit " + JSON.stringify({ f, dist: +dist.toFixed(3), r: +r.toFixed(3), vel: vel.map((v) => +v.toFixed(2)) }));
    __fx.reg(p, 0.28, D);
    const o = () => ({ p: s.ball.getWorldPosition(new s.ball.position.constructor()).toArray(), r: 0.135 });
    // A spiral: the ball flies point-first at the lens, turning about its long axis, so it reads as a round disc.
    if (!s.spiral) { s.spiral = 1; __fix.pre(() => { s.ball.children[0].rotation.set(0, 0, 0); s.ball.rotation.set(Math.PI / 2, (s.spin = 10.5 * (s.tt ?? 0)), 0); }); }
    __fx.join(o, o, t, T - 1 / fps, 0.2);
    __fx.set({ ...__fx.axis(p, D, dist, 28), near: 0.005 });
  },
};
