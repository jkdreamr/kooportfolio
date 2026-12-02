// r5 (111 f): Kitchen (Home), the real Lunch Rush game: a burger being stacked on the board. The patty is already
// plated on frame 0; the order's three toppings drop on beats 2, 3 and 4 (the top bun is left off: it serves the
// plate and the burger disappears at once).
import { enter, move } from "./_reveal.mjs";
const room = enter("home", "kitchen");
export default {
  id: "r5",
  frames: 111,
  // Play the rush through the game's QA handle up to the first three-topping order (the ninth), patty cooked and plated.
  setup: async (page) => {
    await room(page);
    await page.evaluate(async () => {
      const nap = (ms) => new Promise((r) => setTimeout(r, ms));
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(t));
      const q = __qa.games.kitchen;
      button("Play Kitchen").click();
      await nap(1000);
      if (q.state().phase === "tutorial") { button("Skip practice").click(); await nap(600); }
      for (let i = 0; i < 6000; i++) {
        const s = q.state();
        if (s.phase !== "service") throw new Error("kitchen phase " + s.phase);
        if (s.served >= 8 && s.next && s.next !== "grill") return;
        if (s.next === "grill") { if (s.heat === null) q.act("grill"); else if (s.heat < 0.95) q.act("tick", 0.2); else q.act("grill"); }
        else if (s.next) q.act("add", s.next);
        else q.act("tick", 0.3);
        await nap(30);
      }
      throw new Error("kitchen never reached the ninth order");
    });
  },
  pageSetup: async function () {
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    __film.hooks.push(() => { if (__film.cam) { __film.cam.near = 0.5; __film.cam.far = 4000; } });
    __film.run(20);
    window.__r5 = 0;
  },
  frame: function (t) {
    const beat = 27.9 / 60, i = window.__r5, q = __qa.games.kitchen;
    if (i < 3 && t >= (i + 1) * beat - 1.5 / 60) {
      window.__r5 = i + 1;
      const next = q.state().next;
      if (next && next !== "grill" && next !== "top") q.act("add", next);
    }
  },
  path: move(111, { pos: [2.9, 1005.7, 3.8], target: [1.7, 1002.0, 0.05], fov: 30 }, { pos: [2.6, 1005.1, 3.2], target: [1.7, 1002.0, 0.05], fov: 30 }),
};
