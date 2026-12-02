// r5 (335 f): steps back from the doorknob [Boring Slide: dominoes / S7]. View width = 0.08 m x 1.5^n, 18 steps, then a constant-speed recede, each
// a 3-frame snap then a hold. The snaps sit on the music's grid (a beat is 335/12 frames) rather than on one
// accelerating curve, because the director fixed where the picture has to be: knob for 2 steps, the whole door by the
// end of beat 3, the house front by the end of bar 1, the island by the end of bar 2, and the last bar is the island
// falling away. The lens keeps one bearing all the way out (no pan, no roll): it backs away along its own axis and
// tilts down. The day runs with the steps: knob, door and house in low morning sun (hour 7), the island in dusk.
import { enter, hideAvatarNear, knobStep, linted, tableFrame } from "./_reveal.mjs";
const beat = 335 / 12;
// the beat on which each snap lands (snap i ends on step i)
const at = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3.25, 3.75, 4, 4.5, 5, 5.5, 6, 6.5];
// After the last snap (beat 6.5) the camera recedes at constant speed so the last frame (334) is W_END wide: the Home
// island centred at about half the frame width, still moving, for the paper session's closing iris.
const W_END = 185, N_END = Math.log(W_END / 0.02) / Math.log(1.5), F7 = 6.5 * beat, W19 = 0.08 * Math.pow(1.5, 18);
const TABLE = linted("r5", Array.from({ length: 346 }, (_, F) => {
  let n = 0;
  for (const a of at) { const x = Math.max(0, Math.min(1, (F - (a * beat - 3)) / 3)); n += x * x * (3 - 2 * x); }
  const w = F > F7 ? W19 + ((W_END - W19) * (F - F7)) / (334 - F7) : 0.08 * Math.pow(1.5, n);
  const day = Math.max(0, Math.min(1, (Math.log(w / 0.08) / Math.log(1.5) - 8.6) / 10.5)), s = day * day * (3 - 2 * day);
  return { ...knobStep(w, N_END), hour: 7 + (18.9 - 7) * s };
}));
export default { id: "r5", frames: 335, setup: enter("home", null, TABLE, 7), pageSetup: hideAvatarNear, frame: tableFrame };
