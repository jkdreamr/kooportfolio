// r3 (111 f) [Forza 0:39.4-0:40.6: track -30 %w/s, zoom +25 %/s, level, near 123]: Beat Lab (Home), the real game
// running (Cloud Trap). The ball sits over pad n (x = -3.3, -1.1, 1.1, 3.3 at z = -2) during beat n and lands on each
// beat. One fast diagonal across the pads: the lens faces the pad row and holds that heading while the camera tracks
// left to right at the ball's own pace (one pad, 2.2 m, a beat) and closes in, so the ball stays near the middle of
// frame. The track runs right, not left like the reference, to keep the sequence's screen direction.
// Film-only fixes (see _fixes.mjs): the pads flash on each landing and the ball touches the pad.
// The game's beat is 28.125 frames and the film's is 335/12 = 27.92, so each frame the take clock is nudged forward
// through the game's own QA seek to keep every landing on the film's beat.
import { enter, track } from "./_reveal.mjs";
const BEAT = 335 / 12, beats = 111 / BEAT;
const TABLE = track("r3", 111, [-4.4, 2.0, 4.4], [-4.4 + 2.2 * beats, 2.0, 2.2], { yaw: 0, pitch: 7, fov: 60 });
const room = enter("home", "music", TABLE);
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
