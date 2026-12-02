// r5 (335 f): steps back from the doorknob [Boring Slide: dominoes / S7]. View width = 0.08 m x 1.5^n, 26 steps, each
// a 3-frame snap then a hold. The snaps sit on the music's grid (a beat is 335/12 frames) rather than on one
// accelerating curve, because the director fixed where the picture has to be: knob for 2 steps, the whole door by the
// end of beat 3, the house front by the end of bar 1, the island by the end of bar 2, and the last bar is the island
// falling away. The day runs with the steps: knob, door and house in low morning sun (hour 7), the island in dusk.
import { enter, hideAvatarNear } from "./_reveal.mjs";
export default {
  id: "r5",
  frames: 335,
  setup: enter("home", null, null, 7),
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const F = t * 60, beat = 335 / 12;
    // the beat on which each snap lands (snap i ends on step i)
    const at = [0.5, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3.25, 3.75, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.6, 9.2, 9.8, 10.4, 11, 11.6];
    let n = 0;
    for (const a of at) { const x = Math.max(0, Math.min(1, (F - (a * beat - 3)) / 3)); n += x * x * (3 - 2 * x); }
    const m = n + Math.log(4) / Math.log(1.5); // __step counts from 0.02 m
    const day = Math.max(0, Math.min(1, (m - 12) / 17));
    __film.hour(7 + (18.9 - 7) * day * day * (3 - 2 * day));
    __film.cam = __step(m);
  },
};
