// Sports OUT ring (film/RINGS.md), one continuous take. Real 1v1 play: from behind and above the shooter the made
// three is released and we follow the ball in. ONE arc: the rim centre is held at the frame centre while the lens
// tips down at a constant 37 deg/s and the camera closes on the rim with one ease-in; it passes the rim looking straight down, and
// the same fall carries on through the net into a film-only golf cup (turf patch on the floor directly under the
// hoop), whose dark fills the lens for the last 2 frames. Yaw never changes; no roll.
import { enterScene } from "./_sports.mjs";
import { installRing, DARK } from "./_ring.mjs";
export default {
  id: "r45",
  frames: 112,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "basketball", gameId: "basketball" }); await page.evaluate(installRing); await page.evaluate((d) => { window.__dark = d; }, DARK); },
  pageSetup: async () => {
    const B = await import("/src/game/scenes/Basketball.tsx"), T = await __ring.three();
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
    // Film-only: a turf patch and a dark cup on the floor straight under the rim.
    const mat = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false, toneMapped: false }), g = new T.Group();
    const flat = (geo, c, y) => { const o = new T.Mesh(geo, mat(c)); o.rotation.x = -Math.PI / 2; o.position.y = y; g.add(o); };
    flat(new T.CircleGeometry(1.15, 64), "#4f8f2e", 0.02); flat(new T.RingGeometry(0.75, 0.78, 64), "#6aa83a", 0.024);
    flat(new T.RingGeometry(0.3, 0.335, 48), "#e8e4d6", 0.028); flat(new T.CircleGeometry(0.3, 48), __dark, 0.03);
    g.position.set(0, 0.12, -5); __qa.scene.add(g);
    // The players are moved off the court as we reach the rim (in frame()): the rebounder otherwise walks across the cup.
    const { RigBatch } = await import("/src/game/world/character/CharacterRig.tsx"), rigs = new Set(), write = RigBatch.prototype.write;
    RigBatch.prototype.write = function (...a) { rigs.add(this); return write.apply(this, a); };
    window.__r45 = { B, fix, back, t: 0, rigs };
    await __fix.noSlowMo?.();
    console.log("[film] r45 ready seed " + seed + " tRel " + tRel.toFixed(2) + " ball " + JSON.stringify(m.map((v) => +v.toFixed(2))));
  },
  frame: (t, f) => {
    const S = __r45, RIM = [0, 3.05, -5], TR = 1.6, A = 0.6, VR = 7.6, PR = 85 / 1.6, b = S.fix.ball;
    S.t = t;
    if (!S.br) { S.br = 0.19; b.traverse((m) => { if (m.geometry?.type === "SphereGeometry") S.br = Math.max(S.br, m.geometry.parameters.radius * m.getWorldScale(new b.position.constructor()).x); }); console.log("[film] r45 ball r " + S.br); }
    if (b.position.y > 3.2) S.up = 1;
    if (S.up && b.position.y < 0.45) S.gone = 1; // the ball has dropped into the hole ahead of us
    let pos, pitch;
    if (t < TR) {
      const u = TR - t, d = VR * u - 0.5 * A * u * u; // distance still to go to the rim: one ease-in
      pitch = -(90 - PR * u) * (Math.PI / 180);
      const D = [-S.back[0] * Math.cos(pitch), Math.sin(pitch), -S.back[2] * Math.cos(pitch)];
      pos = __fx.sub(RIM, __fx.mul(D, d));
    } else {
      const u = t - TR; pitch = -Math.PI / 2;
      pos = [RIM[0], Math.max(0.19, RIM[1] - (VR * u + 0.5 * A * u * u)), RIM[2]];
    }
    // The ball drops into the hole ahead of us: it is gone once we are on it.
    // (the ball stays in picture: the take ends as it drops onto the hole)
    // From the first frame both players' routes go round the cup instead of across it: neither may come within KEEP of
    // the point under the hoop, so nobody enters (or is removed from) the frame as we look straight down.
    { const g = S.B.court, KEEP = 3.1; for (const m of [g.p, g.r]) { const dx = m.x, dz = m.z + 5, d = Math.hypot(dx, dz); if (d < KEEP) { const k = KEEP / Math.max(d, 1e-3); m.x = dx * k; m.z = -5 + dz * k; } } }
    const p = Math.max(pitch, -89.9 * (Math.PI / 180));
    const D = [-S.back[0] * Math.cos(p), Math.sin(p), -S.back[2] * Math.cos(p)];
    // Opens on the basketball in the shooter's hands (round-object join out of the golf ball), then pulls back off it
    // so the shooter is in frame for the release.
    __fx.join(() => ({ p: b.getWorldPosition(new b.position.constructor()).toArray(), r: S.br }), null, t, 9, 0.5);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.02 });
    if (f % 6 === 0) console.log("[film] r45 " + f + " " + JSON.stringify(pos.map((v) => +v.toFixed(2))) + " pitch " + ((pitch * 180) / Math.PI).toFixed(1) + " ball " + JSON.stringify(b.position.toArray().map((v) => +v.toFixed(2))) + " " + S.B.court.ball.phase);
  },
};
