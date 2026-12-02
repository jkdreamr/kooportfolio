// r4, first 72 of 112 f: part 4. Go room (Home): low over the real 9x9 board with a game in progress (played through the
// game's own board buttons in two-player "Local" mode); two more stones land on beats 2 and 3 inside the shot.
// The Go room and the island are separate scenes in the app, so r4 is two renders joined at frame 72 (see r4b, _r4.sh).
import { enter, fly } from "./_reveal.mjs";
const W = [2.2, 0.98, -4.5]; // the middle stone in the white bowl
const PATH = fly(72, [
  { p: [-10.5, 3.0, 0.8], look: [-4, 0, -3], roll: 0, pitch: 30 },
  { p: [-6.6, 2.8, -0.2], look: [-1.5, 0, -3], roll: 3, pitch: 30 },
  { p: [-3.4, 2.7, -1.0], look: [-1.2, 0, -3], roll: 2, pitch: 32 },
  { p: [-0.4, 2.6, -1.9], look: W, roll: -2 },
  { p: [0.9, 1.79, -3.2], look: W, roll: -1 },
  { p: [1.94, 1.142, -4.24], look: W, roll: 0 },
  { p: [2.148, 1.012, -4.448], look: W, roll: 0 },
], { fov: 36, tail: { p: [2.169, 0.999, -4.469], look: W } });
const room = enter("home", "go", PATH.keys[0]);
export default {
  id: "r4a",
  frames: 72,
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
      const opening = [[6, 2], [2, 6], [2, 2], [6, 6], [4, 4], [6, 4], [2, 4], [4, 6], [5, 5], [5, 6], [6, 5], [7, 5]];
      for (const [c, r] of opening) { cells()[r * 9 + c].click(); await nap(200); }
      const n = cells().filter((b) => / stone/.test(b.getAttribute("aria-label"))).length;
      if (n !== opening.length) throw new Error("Go opening: " + n + " stones");
    });
  },
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    __film.hooks.push(() => {
      __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
      const c = __film.cam;
      if (c && c.pos) { c.near = Math.max(0.01, Math.min(0.25, 0.3 * Math.hypot(c.pos[0] - 2.2, c.pos[1] - 0.98, c.pos[2] + 4.5))); c.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
    window.__r4 = 0;
  },
  frame: function (t) {
    __noVoid();
    const moves = [[7, 4], [7, 3], [5, 4]], beat = 27.9 / 60, i = window.__r4;
    // Clicked one 60 fps frame ahead of the beat: React commits the stone before the next frame is drawn.
    if (i < moves.length && t >= (i + 1) * beat - 1.5 / 60) {
      window.__r4 = i + 1;
      [...document.querySelectorAll("button")].filter((b) => b.getAttribute("role") === "gridcell")[moves[i][1] * 9 + moves[i][0]].click();
    }
  },
  path: PATH,
};
