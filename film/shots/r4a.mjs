// r4, first 72 of 112 f: part 4. Go room (Home): low over the real 9x9 board with a game in progress (played through the
// game's own board buttons in two-player "Local" mode); two more stones land on beats 2 and 3 inside the shot.
// The Go room and the island are separate scenes in the app, so r4 is two renders joined at frame 72 (see r4b, _r4.sh).
import { enter, fly } from "./_reveal.mjs";
const PATH = fly(72, [
  { p: [-10.5, 3.4, 1.6], look: [-3, 1.5, -3], roll: 0 },
  { p: [-7, 3.0, 0.4], look: [-2, 1.5, -3], roll: 4 },
  { p: [-3.6, 2.7, -0.4], look: [-1.3, 1.5, -3], roll: 2 },
  { p: [-0.6, 2.7, -0.5], look: [0.6, 1.4, -3.4], roll: -3 },
  { p: [2.2, 2.9, -0.6], look: [4.5, 1.0, -5], roll: -5 },
  { p: [5, 3.1, -1.2], look: [7.5, 0.8, -8], roll: -3 },
]);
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
      if (__film.cam) { __film.cam.near = 0.5; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
    window.__r4 = 0;
  },
  frame: function (t) {
    const moves = [[7, 4], [7, 3], [5, 4]], beat = 27.9 / 60, i = window.__r4;
    // Clicked one 60 fps frame ahead of the beat: React commits the stone before the next frame is drawn.
    if (i < moves.length && t >= (i + 1) * beat - 1.5 / 60) {
      window.__r4 = i + 1;
      [...document.querySelectorAll("button")].filter((b) => b.getAttribute("role") === "gridcell")[moves[i][1] * 9 + moves[i][0]].click();
    }
  },
  path: PATH,
};
