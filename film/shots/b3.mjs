// b3 (56 f, 2 beats): #12, into the screen. Beat Lab (Home), the real game running (Cloud Trap): level, straight down
// the room's centre line at constant speed, over the pads as the ball lands and they light, into the display board
// behind them, ending (30-fps frame 27) where a 16:9 area of the board's dark panel fills the frame. The assembly lays the Go shot on
// the board (see _v5.py). Game set-up, beat lock and the pad-glow fix are r3a's.
import { enter, linted } from "./_reveal.mjs";
export const SCREEN = { c: [0, 2.31, -6.13], w: 1.4222, h: 0.8 }; // 16:9 area of the board's dark panel (0.8 m high)
const N = 56, D1 = SCREEN.h / 2 / Math.tan((50 * Math.PI) / 360), Z0 = 2.2;
export const TABLE = linted("b3", Array.from({ length: N + 11 }, (_, f) => {
  const z = Z0 + (SCREEN.c[2] + D1 - Z0) * (f / (N - 2));
  return { pos: [0, SCREEN.c[1], z], target: [0, SCREEN.c[1], z - 8], fov: 50, roll: 0 };
}));
const room = enter("home", "music", TABLE);
export default {
  id: "b3",
  frames: 56,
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
  },
  // The player's flow pad, tapped on each beat through the QA handle.
  frame: function (t, f, fps) {
    const q = __qa.games.music, film = 335 / 12 / 60; // seconds per film beat
    if (!window.__r3go) { window.__r3go = true; q.act("start"); if (q.state().phase !== "playing") throw new Error("Beat Lab did not start"); }
    // The world steps 1 / fps after this and is then drawn, so put the take clock one step before this frame's beat time.
    const g = q.state().grid;
    q.act("seek", g.countIn + (t / film) * g.beatS - 1 / fps);
    const n = Math.floor(t / film + 1e-6);
    if (n !== window.__r3beat) { window.__r3beat = n; q.act("tap"); }
    __padGlow(t / film);
    const c = window.__table[Math.round(t * 60)];
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
  },
};
