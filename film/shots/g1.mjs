// g1 (220 f: 112 of pre-roll shown on the Beat Lab board, 84 = 3 beats, then 24 seen through the keyhole): plumb drop on the Go board. Lens straight down, no rotation, one vertical line over the centre
// point, falling at one constant zoom rate (6 m to 0.6 m above the board), already moving on frame 0 and still moving
// on the last. A film-only hand brings a black stone in from the bottom of frame and sets it on the centre point on
// beat 2 (f56), then leaves. The game on the board is real (played through the game's buttons); the centre stone and
// the hand are film-only props.
import { enter, linted } from "./_reveal.mjs";
import { STONE_GLSL } from "./br.mjs";
const OUT = !!process.env.FILM_OUT, B = [-1.5, 1.66, -3], P = 140, N = OUT ? 96 : 84 + P, // 24 more play inside the keyhole
   WIDE = +(process.env.FILM_WIDE || 1); // P frames of pre-roll play on the Beat Lab board (through the run-up on the Cognition monitor too)
const FOV = (2 * Math.atan(WIDE * Math.tan((50 * Math.PI) / 360)) * 180) / Math.PI;
// over the last beat the lens also closes in (ease-in only), so the black stone covers the whole frame by f P+82
const zoom = (f) => { const u = Math.max(0, Math.min(1, (f - P - 50) / 33)); return (2 * Math.atan(WIDE * Math.tan((50 * Math.PI) / 360) * Math.pow(0.26, u * u)) * 180) / Math.PI; };
// pre-roll: a slow sink that speeds up over its last 36 frames to the drop's own rate, so nothing changes speed at f P
const R1 = Math.log(10) / 83, R0 = 0.0015, RL = 36, pre = (f) => { const q = P - f; return q <= RL ? R1 * q - ((R1 - R0) * q * q) / (2 * RL) : R1 * RL - ((R1 - R0) * RL) / 2 + R0 * (q - RL); };
// FILM_OUT: the same room seen back along the keyhole pull-back's own lens direction (e1.mjs: 33 deg round, 42 deg down),
// drawing back off the centre stone from where it covers the lens: the view behind the keyhole, rendered, for _v5.py
const AZ = 0.58, EL = 0.73, dirO = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)], ST = [-1.5, 1.54, -3];
const TABLE = linted(OUT ? "g1o" : "g1", Array.from({ length: N + 11 }, (_, f) => {
  if (OUT) { const w = 0.3 * Math.exp(3.3 * (1 - Math.exp(-f / 25))); let d = w / 1.121, fov = 35;
    if (d < 1.2) { fov = (Math.atan((w / 2.4) * (9 / 16)) * 360) / Math.PI; d = 1.2; }
    return { pos: ST.map((v, i) => v + dirO[i] * d), target: ST, fov, roll: 0 }; }
  const y = B[1] + (f < P ? 6 * Math.exp(pre(f)) : 6 * Math.pow(0.1, (f - P) / 83));
  return { pos: [B[0], y, B[2]], target: [B[0], y - 8, B[2] - 1e-6], quat: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], fov: zoom(f), roll: 0 };
}));
const room = enter("home", "go", TABLE);
export default {
  id: OUT ? "g1o" : WIDE > 1 ? "g1_w" : "g1",
  frames: N,
  setup: async (page) => {
    page.on("console", (m) => { const x = m.text(); if (x.startsWith("g1stone")) console.log(x); });
    await room(page);
    await page.evaluate((g) => { window.__stoneGlsl = g; }, STONE_GLSL);
    await page.evaluate(async () => {
      const nap = (ms) => new Promise((r) => setTimeout(r, ms));
      const all = () => [...document.querySelectorAll("button")];
      all().find((b) => b.textContent.trim().startsWith("Play Go")).click();
      await nap(800);
      all().find((b) => b.getAttribute("role") === "radio" && b.textContent.trim() === "Local").click();
      await nap(400);
      const cells = () => all().filter((b) => b.getAttribute("role") === "gridcell");
      // [column, row], Black first.
      const opening = [[6, 2], [2, 6], [6, 4], [4, 6], [2, 2], [6, 6], [2, 4], [5, 5], [5, 6], [6, 5], [7, 5]];
      for (const [c, r] of opening) { cells()[r * 9 + c].click(); await nap(200); }
      const n = cells().filter((b) => / stone/.test(b.getAttribute("aria-label"))).length;
      if (n !== opening.length) throw new Error("Go opening: " + n + " stones");
    });
  },
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    window.__shell[3].visible = false;
    // film-only props
    const V = __qa.camera.position.constructor, v = new V(); let src = null, Box = null;
    __qa.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!Box && o.geometry.type === "BoxGeometry") Box = o.geometry.constructor;
      if (!src && o.geometry.type === "SphereGeometry" && Math.abs(v.setFromMatrixPosition(o.matrixWorld).y - 1.54) < 0.01 && o.material.color.getHexString() === "202927") src = o;
    });
    if (!src || !Box) throw new Error("g1: no real black stone found");
    const Mesh = src.constructor, Group = src.parent.constructor;
    const black = src.material.clone();
    black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", window.__stoneGlsl + "\n#include <dithering_fragment>"); };
    black.customProgramCacheKey = () => "film-stone-gloss";
    const Sph = src.geometry.constructor, stone = new Mesh(new Sph(src.geometry.parameters.radius, 64, 32), black); stone.scale.setFromMatrixScale(src.matrixWorld); stone.name = "film-stone"; window.__stoneR = src.geometry.parameters.radius * stone.scale.x; console.log("g1stone " + JSON.stringify({ r: src.geometry.parameters.radius, s: stone.scale.toArray() }));
    const skin = src.material.clone(); skin.color.set("#e2b48f"); skin.roughness = 0.8;
    const cuff = src.material.clone(); cuff.color.set("#34495e"); cuff.roughness = 0.9;
    const hand = new Group(); hand.name = "film-hand";
    const round = new Sph(0.5, 32, 16); const part = (m, size, at, rx) => { const o = m === cuff ? new Mesh(new Box(size[0], size[1], size[2]), m) : new Mesh(round, m); if (m !== cuff) o.scale.set(size[0] * 1.2, size[1] * 1.2, size[2] * 1.12); o.position.set(at[0], at[1], at[2]); if (rx) o.rotation.x = rx; o.castShadow = true; hand.add(o); };
    // local frame: the stone at the origin, the arm running back to +z (the bottom of frame)
    part(skin, [0.3, 0.26, 1.5], [-0.17, 0.3, 0.62], 0.12);   // index finger, over the stone
    part(skin, [0.3, 0.26, 1.6], [0.17, 0.32, 0.6], 0.12);    // middle finger
    part(skin, [0.28, 0.24, 1.2], [0.5, 0.2, 1.1], 0.1);      // ring finger, tucked
    part(skin, [0.3, 0.26, 0.9], [-0.62, 0.1, 1.35], 0);      // thumb
    part(skin, [1.5, 0.45, 1.7], [0.1, 0.45, 2.2], 0.05);     // palm
    part(skin, [1.15, 0.6, 1.4], [0.15, 0.5, 3.6], 0);        // wrist
    part(cuff, [1.5, 0.8, 9], [0.2, 0.5, 8.6], 0);            // sleeve
    __qa.scene.add(hand); __qa.scene.add(stone);
    window.__hand = hand; window.__stone = stone;
    __film.hooks.push(() => {
      __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
      if (__film.cam) { __film.cam.near = 0.01; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
  },
  frame: function (t) {
    const f0 = t * 60, f = Math.max(0, f0 - 140);
    const T_ = window.__table, X_ = Math.max(0, Math.min(T_.length - 1.001, t * 60)), i_ = Math.floor(X_), u_ = X_ - i_, a_ = T_[i_], b_ = T_[i_ + 1], L_ = (p, q) => p.map((v, n) => v + (q[n] - v) * u_);
    const c = { pos: L_(a_.pos, b_.pos), target: L_(a_.target, b_.target), quat: a_.quat && L_(a_.quat, b_.quat), fov: a_.fov + (b_.fov - a_.fov) * u_, hour: a_.hour }; // sub-frame time: the motion blur samples between table entries
    if (c.quat == null) { window.__hand.visible = false; window.__stone.position.set(-1.5, 1.54, -3); for (const o of window.__shell) o.visible = false; __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 }; return; }
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
    const L = 56, ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    // f0 156-196 (frames 78-98 of the shot, the part the edit uses): the stone starts close under the lens, where it
    // covers about 75 % of the frame (as Banner Rush's Go Stone leaves it), and falls away, from rest, into the fingers,
    // which slide in from the bottom edge behind it and set it on the point at f0 196 (beat). Then the hand draws back.
    const v = Math.max(0, Math.min(1, (f0 - 156) / 40)), a = (1 - v) * (1 - v), o = Math.max(0, Math.min(1, (f - L) / 28)), out = o * o;
    const hx = -1.5, hy = 1.54 + 0.9 * a, hz = -3 + 3 * a, set = f0 >= 196;
    const w = Math.min(1, v / 0.7), fall = w * w * (3 - 2 * w), d0 = (270 / Math.tan((25 * Math.PI) / 180)) * window.__stoneR / 352;
    // the fall is even in screen size (1 / distance), and the stone's place in the frame slides from the centre to the fingers
    const dh = c.pos[1] - hy, d = 1 / ((1 - fall) / d0 + fall / dh), k = (fall * d) / dh;
    window.__stone.position.set(set ? -1.5 : c.pos[0] + (hx - c.pos[0]) * k, set ? 1.54 : c.pos[1] - d, set ? -3 : c.pos[2] + (hz - c.pos[2]) * k);
    window.__hand.position.set(hx, (set ? 1.54 : hy) + 0.3 * out, (set ? -3 : hz) + 2.5 * out);
  },
};
