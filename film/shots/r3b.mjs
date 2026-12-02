// r3b (55 f, 2 beats; second half of r3): plumb drop [launch films, device 6]. Go room (Home): the lens points
// straight down and falls on a vertical line at a constant 5.4 m/s over the real 9x9 board (centre [-1.5, 1.45, -3],
// about 5 m wide) with a game in progress, played through the game's own board buttons in two-player "Local" mode;
// a stone is placed on beat 2. No rotation. It ends on the frame where the board fills 60% of the width.
// The film-only ceiling is hidden for this shot so the drop can start above the walls.
import { enter, linted, RELAY_FOV, RELAY_HALF } from "./_reveal.mjs";
const B = [-1.5, 1.45, -3], stop = 5 / (0.6 * 2 * RELAY_HALF), V = 5.4;
const TABLE = linted("r3b", Array.from({ length: 55 + 11 }, (_, f) => {
  const y = B[1] + stop + (V * (55 - f)) / 60;
  return { pos: [B[0], y, B[2]], target: [B[0], y - 8, B[2] - 1e-6], quat: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], fov: RELAY_FOV, roll: 0 };
}));
const room = enter("home", "go", TABLE);
export default {
  id: "r3b",
  frames: 55,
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
      if (__film.cam) { __film.cam.near = 0.25; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
    window.__r4 = 0;
    window.__shell[3].visible = false;
  },
  frame: function (t) {
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
    const moves = [[7, 4]], beat = 335 / 12 / 60, i = window.__r4;
    // Clicked one 60 fps frame ahead of the beat: React commits the stone before the next frame is drawn.
    if (i < moves.length && t >= (i + 1) * beat - 1.5 / 60) {
      window.__r4 = i + 1;
      [...document.querySelectorAll("button")].filter((b) => b.getAttribute("role") === "gridcell")[moves[i][1] * 9 + moves[i][0]].click();
    }
  },
};
