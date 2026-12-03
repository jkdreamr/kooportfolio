// s5: Skate park, chased at rail height. One line: ollie onto the long rail, 50-50 grind its full length, kickflip off the end.
// Free skate started through the game's QA handle; the skater is placed at the run-up with QA "set", then driven with
// the game's own inputs (held Shift = grind, QA jump and trick).
import { enterScene } from "./_sports.mjs";
export default {
  id: "s5",
  frames: +process.env.FILM_FRAMES || 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "skate", gameId: "skate" }),
  pageSetup: async () => {
    const q = __qa.games.skate, tick = () => new Promise((r) => setTimeout(r, 200));
    q.act("start", "free");
    await tick(); __film.run(5); await tick();
    q.act("set", { x: -3.6, z: 4.6, heading: 0, speed: 8.5 });
    __film.run(1, 1000 / 60);
    let rig = null;
    __qa.scene.traverse((o) => { if (!rig && o.type === "Group" && Math.abs(o.position.x + 7.2) < 0.3 && Math.abs(o.position.z - 9) < 0.8) rig = o; });
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    __film.run(1, 1000 / 60);
    window.__s5 = { q, rig, i: 0 };
    console.log("[film] s5 dim " + __fix.dim(+(window.__s5dim ?? 0.5))); // the park floor is cream: at the evening's light it is not a white ground
    await __fx.T3(); console.log("[film] s5 sky " + __fx.sky(0.9)); __fx.floor(+(window.__s5fl ?? 0.33));
    __fix.skate(rig);
    console.log("[film] s5 ready", !!rig, JSON.stringify(q.state()).slice(0, 200));
  },
  frame: (t, f, fps) => {
    if (!__s5.warm) { __s5.warm = 1; __film.run(1, 0.01); }
    const s = __s5, fr = Math.round(t * 60); // 60 fps frame index, so the inputs land on the same moment at any fps
    if (fr >= 2 && !s.jumped) { s.jumped = 1; s.q.act("jump"); }
    if (fr >= 70 && !s.flipped) { s.flipped = 1; s.q.act("trick", "kickflip"); }
    // Film-only: sparks thrown back from the trucks while the board is on the rail (the game's own grind effect is a HUD ring, not in the 3D picture).
    if (!s.spr && !s.sprq) { s.sprq = 1; __fix.spray({ color: "#ffb347", size: 0.035, n: 700, floor: 0, additive: true, opacity: 1 }).then((S) => { s.spr = S; __fix.pre(() => S.update(s.tt)); }); }
    s.tt = t;
    if (s.spr && /grind/i.test(s.q.state().message || "") && s.gp) { const q = s.rig.position, h = Math.max(1e-4, t - s.gt), v = [(q.x - s.gp[0]) / h, 0, (q.z - s.gp[2]) / h];
      if (!s.g0) { s.g0 = 1; console.log("[film] s5 grind start " + f); }
      s.spr.emit([q.x, q.y + 0.02, q.z], [v[0] * 0.25, 1.1, v[2] * 0.25], 2, 2.0, 0.16, t); }
    s.gp = s.rig.position.toArray(); s.gt = t;
    const m = s.q.state().message;
    if (m !== s.m) { s.m = m; console.log("[film] s5", f, m); }
    // Chase beside the board on a fixed view axis across his line. The camera's own track is one straight line: it
    // matches his ground speed, closes along the view axis in one ease, and climbs at a constant rate. It does not
    // follow his ollie or kickflip, so he rises and drops within the frame.
    const p = s.rig.position, T = 112 / 60, c = t / T; // constant close, no ease (Riders Republic 0:13.3)
    __fx.reg([p.x, p.y + 0.08, p.z], 0.82, [-1, 0, 1]);
    __fix.look([p.x, p.y + 0.45, p.z], [1.5, 0.35, 1.4], 45);
    if (!s.wheel) {
      const V = p.constructor, c = __film.cam?.pos ?? [0, 0, 0], ws = [];
      s.rig.children[0].traverse((o) => { if (o.isMesh && o.geometry.type === "CylinderGeometry") ws.push(o); });
      const w = (o) => o.getWorldPosition(new V());
      s.wheel = ws.sort((x, y) => w(x).z - w(y).z).pop(); // nearest the lens along the view axis
      s.wr = (s.wheel.geometry.parameters.radiusTop || 0.03) * s.wheel.getWorldScale(new V()).x; s.V = V;
      console.log("[film] s5 wheels " + ws.length + " r " + s.wr.toFixed(3));
    }
    // Film-only wheel surface (tread, bearing, axle nut), turning with the board's speed so the spin reads.
    if (!s.wsk) { const T = __fx.st3(), mats = [__fx.paint.tread, __fx.paint.hub, __fx.paint.hub].map((pt, i) => new T.MeshLambertMaterial({ map: __fx.canvas(512, i ? 512 : 128, pt, 5 + i) }));
      s.wsk = []; s.rig.children[0].traverse((o) => { if (o.isMesh && o.geometry.type === "CylinderGeometry") s.wsk.push(o); });
      s.wsk = s.wsk.map((o) => { const k = new T.Mesh(o.geometry, mats); k.scale.setScalar(1.04); o.add(k); return k; });
      __fix.pre(() => { for (const k of s.wsk) k.rotation.y = -22 * (s.tt ?? 0); }); }
    const o = () => ({ p: s.wheel.getWorldPosition(new s.V()).toArray(), r: s.wr, d: __fx.grow(55 - t * fps, s.wr, 62) }); // OUT: the wheel grows x1.5 a frame and covers the frame on the last 2
    // The cut in (30 fps frame 28 of the take): the lens starts 3 cm under the deck, between the trucks, so the deck's
    // underside covers it, and the deck leaves to the right at 0.9 of a frame width per frame as the lens drops back
    // onto its chase line (the same direction and speed as the oar blade that ends rowing).
    const IN = 1, fo = Math.round(t * fps);
    if (!s.deck) {
      // The deck: the board mesh with the largest footprint (bounding box, whatever its geometry type).
      let best = 0;
      s.rig.children[0].traverse((m) => { if (!m.isMesh) return; m.geometry.boundingBox || m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, ws = m.getWorldScale(new s.V()), e = [(b.max.x - b.min.x) * ws.x, (b.max.y - b.min.y) * ws.y, (b.max.z - b.min.z) * ws.z].sort((x, y) => x - y); if (e[1] * e[2] > best) { best = e[1] * e[2]; s.deck = m; s.dh = e[0] / 2; } });
      console.log("[film] s5 deck " + s.deck.geometry.type + " " + best.toFixed(3) + " h " + s.dh.toFixed(3));
    }
    const deck = () => { const bb = s.deck.geometry.boundingBox, q = new s.V().addVectors(bb.min, bb.max).multiplyScalar(0.5).applyMatrix4(s.deck.matrixWorld); return { p: [q.x, q.y, q.z], r: 0.45, d: __fx.grow(t * fps, +(window.__s5r ?? 0.45), 62, 0.08) }; }; // the deck, centred, at the spot and size rowing's oar blade ends on
    __fx.join(deck, o, t, 50 / fps, 0.3, 0.33, 5 / fps);
    // Forward travel: behind him on his own line down the park, lens fixed along the line and slightly down, closing
    // at a constant rate. The camera stays at one height, so his ollie and kickflip rise within the frame.
    if (f % 10 === 0) console.log("[film] s5p " + f + " " + JSON.stringify(p.toArray().map((v) => +v.toFixed(2))));
    __fx.set(__fx.axis([p.x, 1.5, p.z], __fx.norm([0.3, 0.25, -1]), 5.2 - 2.2 * c, 62));
  },
};
