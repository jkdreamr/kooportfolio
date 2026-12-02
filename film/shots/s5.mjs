// s5: Skate park, chased at rail height. One line: ollie onto the long rail, 50-50 grind its full length, kickflip off the end.
// Free skate started through the game's QA handle; the skater is placed at the run-up with QA "set", then driven with
// the game's own inputs (held Shift = grind, QA jump and trick).
import { enterScene } from "./_sports.mjs";
export default {
  id: "s5",
  frames: 112,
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
    console.log("[film] s5 ready", !!rig, JSON.stringify(q.state()).slice(0, 200));
  },
  frame: (t, f, fps) => {
    if (!__s5.warm) { __s5.warm = 1; __film.run(1, 0.01); }
    const s = __s5, fr = Math.round(t * 60); // 60 fps frame index, so the inputs land on the same moment at any fps
    if (fr >= 2 && !s.jumped) { s.jumped = 1; s.q.act("jump"); }
    if (fr >= 70 && !s.flipped) { s.flipped = 1; s.q.act("trick", "kickflip"); }
    const m = s.q.state().message;
    if (m !== s.m) { s.m = m; console.log("[film] s5", f, m); }
    // Chase beside the board at rail height, looking across the line so he travels left to right; close until his
    // body covers the lens on the kickflip.
    const p = s.rig.position, q = __fx.soft("s5p", [p.x, 0, p.z], t, 0.03), T = 112 / 60, e = __fx.smooth(t / T), c = __fx.smooth((t - (T - 0.45)) / 0.45);
    __film.cam = { pos: [q[0] + 2.3 - 0.4 * e - 1.55 * c, 0.55 + 0.25 * e + 0.5 * c, q[2] + 1.6 - 2.0 * e + 0.4 * c], target: __fx.soft("s5", [p.x, p.y + 0.75, p.z - 0.5 + 0.5 * c], t, 0.04), fov: 58, near: 0.05 };
  },
};
