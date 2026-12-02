// r4, first 72 of 112 f: part 4. Go room (Home): low over the real 9x9 board with a game in progress (played through the
// game's own board buttons in two-player "Local" mode); two more stones land on beats 2 and 3 inside the shot.
// The Go room and the island are separate scenes in the app, so r4 is two renders joined at frame 72 (see r4b, _r4.sh).
import { enter, flight } from "./_reveal.mjs";
// One straight line, left to right and down: over the board (centre [-1.5, 1.45, -3]) and on into the white stone
// bowl, the lens looking along the travel tilted a little further down, until the stones fill it (the cut to r4b).
const W = [2.2, 0.98, -4.5]; // the middle stone in the white bowl
const END = [2.165, 1.0, -4.485], OVER = [-1.5, 2.2, -3], back = 2.2; // starts `back` board-to-bowl lengths before the board
// [Evil Genius 2 0:08.5-0:11.5: zoom +11 %/s, ends fast, ends with an object filling the frame]: it enters at half
// its mean speed and accelerates all the way into the bowl.
const TABLE = flight("r4a", 72, [OVER.map((v, i) => v - (END[i] - v) * back), END], { fov: 40, pitch: 6, ease: (u) => 0.5 * u + 0.5 * u * u * u });
const room = enter("home", "go", TABLE);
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
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
    const moves = [[7, 4], [7, 3], [5, 4]], beat = 27.9 / 60, i = window.__r4;
    // Clicked one 60 fps frame ahead of the beat: React commits the stone before the next frame is drawn.
    if (i < moves.length && t >= (i + 1) * beat - 1.5 / 60) {
      window.__r4 = i + 1;
      [...document.querySelectorAll("button")].filter((b) => b.getAttribute("role") === "gridcell")[moves[i][1] * 9 + moves[i][0]].click();
    }
  },
};
