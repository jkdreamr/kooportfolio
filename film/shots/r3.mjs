// r3 (111 f): Beat Lab (Home), the real game running: the four beat pads light and rise in turn, one per beat, with
// the game's own bouncing marker and pulse ring. Beat "Cloud Trap" is 128 BPM = 28.125 frames a beat at 60 fps (the
// cut wants 27.9), running on the game's own clock from the first beat of bar 1 at frame 0.
import { enter, move } from "./_reveal.mjs";
const room = enter("home", "music");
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
      if (__film.cam) { __film.cam.near = 0.5; __film.cam.far = 4000; }
    });
    __film.run(20);
    const q = __qa.games.music;
    q.act("start");
    q.act("seek", q.state().grid.countIn); // skip the count-in: frame 0 is beat 1 of bar 1
    if (q.state().phase !== "playing") throw new Error("Beat Lab did not start");
  },
  // The player's flow pad, tapped on each beat through the QA handle.
  frame: function () {
    const q = __qa.games.music, s = q.state(), n = Math.floor((s.time - s.grid.countIn) / s.grid.beatS + 1e-6);
    if (n !== window.__r3beat) { window.__r3beat = n; q.act("tap"); }
  },
  path: move(111, { pos: [3.4, 5.4, 5.0], target: [0.5, 0.5, -1.7], fov: 32 }, { pos: [2.8, 4.7, 4.1], target: [0.5, 0.5, -1.7], fov: 32 }),
};
