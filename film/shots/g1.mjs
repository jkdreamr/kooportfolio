// g1 (84 f, 3 beats) RING CHAIN PROOF: plumb drop on the Go board. Lens straight down, no rotation, one vertical line
// over the centre point, ease-in only. A film-only hand brings a black stone in from the bottom of frame and sets it on
// the centre point on beat 2 (f56); the hand leaves and the stone grows until its black fills the lens (g2's keyhole).
// The game on the board is real (played through the game's buttons); the centre stone and the hand are film-only props:
// the stone reuses a real stone's geometry with a flat black output so black is black.
import { enter, linted } from "./_reveal.mjs";
const B = [-1.5, 1.66, -3], N = 84, Y1 = B[1] + 0.08, BOWL = [-5.2, 4.67, -1.7];
// One arc, lens fixed straight down: frame 0 is over the black-stone bowl (its rim, r 0.745, matching c1's rug), the
// lens slides to the board's centre point by f47 while it starts to fall, then drops plumb onto the stone.
const TABLE = linted("g1", Array.from({ length: N + 11 }, (_, f) => {
  const u = Math.min(1, f / (N - 5)), y = Y1 + (BOWL[1] - Y1) * (1 - u * u), w = u < 0.6 ? (1 - u / 0.6) ** 2 : 0;
  const x = B[0] + (BOWL[0] - B[0]) * w, z = B[2] + (BOWL[2] - B[2]) * w;
  return { pos: [x, y, z], target: [x, y - 8, z - 1e-6], quat: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], fov: 50, roll: 0 };
}));
const room = enter("home", "go", TABLE);
export default {
  id: "g1",
  frames: 84,
  setup: async (page) => {
    await room(page);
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
    black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);\n#include <dithering_fragment>"); };
    black.customProgramCacheKey = () => "film-flat-black";
    const stone = new Mesh(src.geometry, black); stone.scale.setFromMatrixScale(src.matrixWorld); stone.name = "film-stone";
    const skin = src.material.clone(); skin.color.set("#e2b48f"); skin.roughness = 0.8;
    const cuff = src.material.clone(); cuff.color.set("#34495e"); cuff.roughness = 0.9;
    const hand = new Group(); hand.name = "film-hand";
    const part = (m, size, at, rx) => { const o = new Mesh(new Box(size[0], size[1], size[2]), m); o.position.set(at[0], at[1], at[2]); if (rx) o.rotation.x = rx; o.castShadow = true; hand.add(o); };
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
    const f = Math.round(t * 60), c = window.__table[f];
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
    const L = 56, ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const a = 1 - ss(f / L);                       // 1 away, 0 on the point
    const lift = f <= L ? 0.2 + 1.3 * Math.min(1, (L - f) / 14) : 0;
    const sx = -1.5, sy = 1.54 + (f < L ? lift * (f > L - 14 ? ss((L - f) / 14) : 1) : 0), sz = -3 + 9 * a;
    window.__stone.position.set(sx, sy, f < L ? sz : -3);
    const out = f <= L ? 0 : ss((f - L) / 16);     // the hand leaves the way it came
    window.__hand.position.set(sx, (f < L ? sy : 1.54) + 0.5 * out, (f < L ? sz : -3) + 11 * out);
  },
};
