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
    __fix.skate(rig);
    console.log("[film] s5 ready", !!rig, JSON.stringify(q.state()).slice(0, 200));
  },
  frame: (t, f, fps) => {
    if (!__s5.warm) { __s5.warm = 1; __film.run(1, 0.01); }
    const s = __s5, fr = Math.round(t * 60); // 60 fps frame index, so the inputs land on the same moment at any fps
    if (fr >= 2 && !s.jumped) { s.jumped = 1; s.q.act("jump"); }
    if (fr >= 70 && !s.flipped) { s.flipped = 1; s.q.act("trick", "kickflip"); }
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
    const o = () => ({ p: s.wheel.getWorldPosition(new s.V()).toArray(), r: s.wr });
    __fx.join(o, o, t, T - 1 / fps);
    // Forward travel: behind him on his own line down the park, lens fixed along the line and slightly down, closing
    // at a constant rate. The camera stays at one height, so his ollie and kickflip rise within the frame.
    if (f % 10 === 0) console.log("[film] s5p " + f + " " + JSON.stringify(p.toArray().map((v) => +v.toFixed(2))));
    __fx.set(__fx.axis([p.x, 0.75, p.z], __fx.norm([0, -0.16, -1]), 5.2 - 2.2 * c, 62));
  },
};
