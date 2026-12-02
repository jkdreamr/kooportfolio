// r5 (335 f): thirty steps back from the doorknob [Boring Slide: dominoes / S7]. View width = 0.02 m x 1.5^n. Each of
// the 30 steps is a 3-frame snap then a hold; the first lands on beat 2 and the next a beat later, then the gap shrinks
// by a fixed ratio so the last step ends 6 frames before the out point. The day runs with the steps: the knob, door and
// house are in low morning sun (hour 7), the village passes through the day, the island ends small in a dusk sky.
import { enter, hideAvatarNear } from "./_reveal.mjs";
export default {
  id: "r5",
  frames: 335,
  setup: enter("home", null, null, 7),
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const F = t * 60, N = 30, beat = 335 / 12, first = beat - 3, last = 335 - 9;
    if (!window.__r5) {
      // start frames of the snaps: gaps beat, beat*q, beat*q^2 ... with q solved so the 30th starts at `last`
      let lo = 0.5, hi = 1;
      const end = (q) => { let a = first; for (let i = 0; i < N - 1; i++) a += beat * Math.pow(q, i); return a; };
      for (let i = 0; i < 60; i++) { const q = (lo + hi) / 2; if (end(q) > last) hi = q; else lo = q; }
      const at = [first]; for (let i = 0; i < N - 1; i++) at.push(at[i] + beat * Math.pow(lo, i));
      window.__r5 = at;
    }
    let n = 0;
    for (const a of window.__r5) { const x = Math.max(0, Math.min(1, (F - a) / 3)); n += x * x * (3 - 2 * x); }
    const day = Math.max(0, Math.min(1, (n - 9) / 21));
    __film.hour(7 + (18.9 - 7) * day * day * (3 - 2 * day));
    __film.cam = __step(n);
  },
};
