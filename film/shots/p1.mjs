// p1 (56 f, 2 beats), from r3a: Beat Lab (Home), the real game running (Cloud Trap).
// Straight at the second pad (1.9 m wide, at [-1.1, 0.85, -2]) from 4.2 to 5.4 m/s (it starts just inside the room divider at z 6). The ball lands on pad 1 on the
// first frame and on the pad the lens is aimed at on beat 2; the cut is the frame where that pad fills 60%.
// Film-only fixes (see _fixes.mjs): the pads flash on each landing and the ball touches the pad.
// The game's beat is 28.125 frames and the film's is 335/12 = 27.92, so each frame the take clock is nudged forward
// through the game's own QA seek to keep every landing on the film's beat.
import { enter, linted } from "./_reveal.mjs";
// p1 RING CHAIN: lens straight down over the first pad (r 0.95, top at [-3.3, 0.85, -2]); frame 0 is the ball landing on it with
// the pad the size k2's speaker ring ended at (80% of the frame height); starts 3.9 m up and rises at constant speed to 4.6 m, where the pad
// matches the round rug that opens c1.
const PAD = [-3.3, 0.85, -2], N1 = 56;
const TABLE = linted("p1", Array.from({ length: N1 + 11 }, (_, f) => {
  const y = PAD[1] + 3.9 + (4.6 - 3.9) * (f / (N1 - 1));
  return { pos: [PAD[0], y, PAD[2]], target: [PAD[0], y - 8, PAD[2] - 1e-6], quat: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], fov: 50, roll: 0 };
}));
const room = enter("home", "music", TABLE);
export default {
  id: "p1",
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
    __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
    if (window.__shell) window.__shell[3].visible = false; // the film-only ceiling, above the lens here
  },
};
