// g1 (56 f, 2 beats) RING CHAIN PROOF, rough: Go room (Home). One straight line at the black stone on the board's
// centre point, the stone held at the frame centre, ease-in only; the stone's black fills the lens for the last 4
// frames (the cut to g2, the keyhole, goes there). Real game in progress, played through the game's own buttons.
import { enter, linted } from "./_reveal.mjs";
const S = [-1.5, 1.5, -3], el = 0.7, DIR = [0, Math.sin(el), Math.cos(el)], D0 = 6.4;
const TABLE = linted("g1", Array.from({ length: 56 + 11 }, (_, f) => {
  const u = Math.min(1, f / 52), d = Math.max(0.25, D0 * (1 - u * u));
  return { pos: S.map((v, i) => v + DIR[i] * d), target: S, fov: 50, roll: 0 };
}));
const room = enter("home", "go", TABLE);
export default {
  id: "g1",
  frames: 56,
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
      if (__film.cam) { __film.cam.near = 0.01; __film.cam.far = 4000; }
    });
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
    window.__r4 = 0;
  },
  frame: function (t) {
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
  },
};
