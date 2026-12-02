// r3 (111 f): part 3. Beat Lab (Home), the real game running (Cloud Trap, 128 BPM = 28.125 frames a beat, the cut wants
// 27.9): low across the four pads while they light and rise in turn, one per beat from frame 0.
import { enter, fly } from "./_reveal.mjs";
const PATH = fly(111, [
  { p: [-11, 2.5, 2.4], look: [-4, 0, -1.5], roll: 0 },
  { p: [-6.5, 2.2, 1.2], look: [-2.2, 0, -2], roll: 3 },
  { p: [-2.9, 1.95, 0.3], look: [-0.9, 0, -2], roll: 2 },
  { p: [0.5, 1.95, 0.1], look: [2.2, 0, -2.2], roll: -2 },
  { p: [4.5, 2.1, 0.1], look: [7.5, 0, -4], roll: -3 },
  { p: [8.5, 2.3, -0.4], look: [10.5, 0, -6], roll: -2 },
], { fov: 36, pitch: 30 });
const room = enter("home", "music", PATH.keys[0]);
export default {
  id: "r3",
  frames: 111,
  // Start a take through the QA handle (the only way into the game's sheet), stop it, pick the beat on the game's own
  // sheet, and leave it ready.
  setup: async (page) => {
    await room(page);
    await page.evaluate(async () => {
      const nap = (ms) => new Promise((r) => setTimeout(r, ms));
      const button = (t) => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
      __qa.games.music.act("start");
      await nap(800);
      button("Stop").click();
      await nap(800);
      button("Cloud Trap").click();
      await nap(800);
      const s = __qa.games.music.state();
      if (s.beat !== 7 || s.phase === "playing") throw new Error("Beat Lab not ready: " + JSON.stringify(s));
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
    const q = __qa.games.music;
    q.act("start");
    q.act("seek", q.state().grid.countIn); // skip the count-in: frame 0 is beat 1 of bar 1
    if (q.state().phase !== "playing") throw new Error("Beat Lab did not start");
  },
  // The player's flow pad, tapped on each beat through the QA handle.
  frame: function () {
    const q = __qa.games.music, s = q.state(), n = Math.floor((s.time - s.grid.countIn) / s.grid.beatS + 1e-6);
    if (n !== window.__r3beat) { window.__r3beat = n; q.act("tap"); }
    __noVoid();
  },
  path: PATH,
};
