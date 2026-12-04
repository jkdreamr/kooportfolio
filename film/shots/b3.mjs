// b3 (56 f, 2 beats): #12, into the screen. Beat Lab (Home), the real game running (Cloud Trap): level, straight down
// the room's centre line at constant speed, over the pads as the ball lands and they light, into the display board
// behind them, ending (30-fps frame 27) where a 16:9 area of the board's dark panel fills the frame. The assembly lays the Go shot on
// the board (see _v5.py). Game set-up, beat lock and the pad-glow fix are r3a's.
import { enter, linted } from "./_reveal.mjs";
export const SCREEN = { c: [0, 2.31, -6.13], w: 1.4222, h: 0.8 }; // 16:9 area of the board's dark panel (0.8 m high)
const X = 68, P = 56 + X, N = 84 + P, D1 = SCREEN.h / 2 / Math.tan((50 * Math.PI) / 360), Z0 = 2.2, WIDE = +(process.env.FILM_WIDE || 1); // P frames of run-up play on a Cognition monitor
const FOV = (2 * Math.atan(WIDE * Math.tan((50 * Math.PI) / 360)) * 180) / Math.PI;
// the push carries on at the run-up's speed and eases down onto the board, so the board grows at a steady rate (about
// 4 % a frame at the end, close to the Go drop's own rate) instead of bursting to full frame in the last two frames
const push = (u) => { const a = Z0, b = SCREEN.c[2] + D1, m0 = b - a, m1 = -0.04 * D1 * 82, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1; };
// From table frame 88 (30-fps frame 44) the push is retimed for the 447-frame cut: slow over the pads for the first two
// ball landings (30-fps frames 49 and 63), then faster down the room, easing onto the board, which fills the frame at
// table frame 194 (30-fps frame 97) and is still closing at about 2 % a frame.
const zOld = (f) => (f < X ? Z0 + 2.2 + 0.2 * Math.pow(1 - f / X, 2) : Z0 + 2.2 * (1 - Math.pow((f - X) / 56, 3.52)));
const S3 = (x) => x * x * (3 - 2 * x), G = (u) => 0.08 * u + 0.92 * S3(Math.pow(u, 1.6));
export const TABLE = linted("b3", Array.from({ length: N + 11 }, (_, f) => {
  const z = f < 88 ? zOld(f) : zOld(88) + (SCREEN.c[2] + D1 - zOld(88)) * G(Math.min(1, (f - 88) / 106));
  return { pos: [0, SCREEN.c[1], z], target: [0, SCREEN.c[1], z - 8], fov: FOV, roll: 0 };
}));
const room = enter("home", "music", TABLE);
export default {
  id: WIDE > 1 ? "b3_w" : "b3",
  frames: N,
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
  frame: function (t0, f, fps) {
    const t = t0 - 124 / 60 + (5 * 335) / 12 / 60; // a ball landing on table frame P (124) and on every film beat either side
    const q = __qa.games.music, film = 335 / 12 / 60; // seconds per film beat
    // The take's prompt words come from a Date.now() seed; 1897 gives the approved cut's board words (MIND, then FLUNK).
    if (!window.__r3go) { window.__r3go = true; const now = Date.now; Date.now = () => 1897; try { q.act("start"); } finally { Date.now = now; } if (q.state().phase !== "playing") throw new Error("Beat Lab did not start"); }
    // The world steps 1 / fps after this and is then drawn, so put the take clock one step before this frame's beat time.
    const g = q.state().grid;
    q.act("seek", g.countIn + (t / film + 4) * g.beatS - 1 / fps); // 4 beats in, so the ball is already bouncing in the run-up
    const n = Math.floor(t / film + 1e-6);
    if (n !== window.__r3beat) { window.__r3beat = n; q.act("tap"); }
    __padGlow(t / film);
    { // hard steps, from the whole frame: the pad under the ball is fully lit for the first two sixteenths of its beat, the
      // pad opposite flashes on the third and the next one on the fourth; nothing fades. The speaker cones pump on the beat.
      const bf = (f / fps - 124 / 60 + (5 * 335) / 12 / 60) / film, six = Math.floor(((bf % 1) + 1) % 1 * 4 + 1e-6), lit = ((Math.floor(bf + 1e-6) % 4) + 4) % 4;
      window.__pads.forEach((p, i) => { const k = (i === lit && six < 2) || (i === (lit + 2) % 4 && six === 2) || (i === (lit + 1) % 4 && six === 3) ? 1 : 0;
        p.disc.material.opacity = k; p.pool.visible = k > 0; p.pool.material.opacity = 0.75 * k;
        for (const m of p.cap) m.material.emissiveIntensity = 1.3 * k; for (const m of p.ring) m.material.emissiveIntensity = 2 * k; });
      if (!window.__cones) { window.__cones = []; __qa.scene.traverse((o) => { if (o.isMesh && o.geometry.type === "CylinderGeometry" && o.material && o.material.color && ["7d8b9a", "273241"].includes(o.material.color.getHexString())) window.__cones.push({ o, s: o.scale.clone() }); }); }
      const pump = six === 0 ? 1.22 : six === 1 ? 1.1 : 1; for (const c of window.__cones) c.o.scale.set(c.s.x * pump, c.s.y, c.s.z * pump);
    }
    const T_ = window.__table, X_ = Math.max(0, Math.min(T_.length - 1.001, t0 * 60)), i_ = Math.floor(X_), u_ = X_ - i_, a_ = T_[i_], b_ = T_[i_ + 1], L_ = (p, q) => p.map((v, n) => v + (q[n] - v) * u_);
    const c = { pos: L_(a_.pos, b_.pos), target: L_(a_.target, b_.target), quat: a_.quat && L_(a_.quat, b_.quat), fov: a_.fov + (b_.fov - a_.fov) * u_, hour: a_.hour }; // sub-frame time: the motion blur samples between table entries
    __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 };
  },
};
