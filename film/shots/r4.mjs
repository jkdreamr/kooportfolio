// r4 (112 f): Go room (Home), a real game in progress on the 9x9 board. The opening is played through the game's own
// board buttons (its place() handler, two-player "Local" mode so no bot thinks during the shot); three more stones
// are played on beats 2, 3 and 4 inside the shot.
import { enter, move } from "./_reveal.mjs";
const room = enter("home", "go");
export default {
  id: "r4",
  frames: 112,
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
    __film.run(20);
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
  path: move(112, { pos: [2.9, 4.1, 0.9], target: [-0.7, 1.4, -2.7], fov: 30 }, { pos: [2.3, 3.6, 0.4], target: [-0.7, 1.4, -2.7], fov: 30 }),
};
