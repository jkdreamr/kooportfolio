// r5 (335 f): one continuous pull back from the doorknob [Boring Slide: dominoes / S7, without the steps: the owner
// asked for a smooth pull-out, no snap-and-hold]. View width = 0.08 m x 1.5^n, n following one monotone curve through
// the director's marks: whole door by the end of beat 3, house front by the end of bar 1, island by the end of bar 2,
// and on the last frame the Home island centred at about half the frame width, still receding, for the paper
// session's closing iris. One bearing all the way (no pan, no roll): the lens backs away along its own axis and tilts
// down. The day runs with it: knob, door and house in low morning sun (hour 7), the island in dusk.
import { enter, hideAvatarNear, knobStep, linted, tableFrame } from "./_reveal.mjs";
const beat = 335 / 12;
const W_END = 185, lg = (w) => Math.log(w / 0.08) / Math.log(1.5), N_END = Math.log(W_END / 0.02) / Math.log(1.5);
// knots [beat, n]; monotone cubic (Fritsch-Carlson) between them, straight on past the last one for the handles
const K = [[0, 0], [3, 10], [4, 13], [6, 17], [8, lg(150)], [334 / beat, lg(W_END)]];
const D = K.slice(1).map((k, i) => (k[1] - K[i][1]) / (k[0] - K[i][0]));
const M = K.map((_, i) => (i === 0 ? D[0] : i === K.length - 1 ? D[i - 1] : (2 * D[i - 1] * D[i]) / (D[i - 1] + D[i])));
const nAt = (b) => {
  const L = K.length - 1; if (b >= K[L][0]) return K[L][1] + M[L] * (b - K[L][0]);
  let i = 0; while (b > K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], t = (b - K[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * M[i] + (-2 * t3 + 3 * t2) * K[i + 1][1] + (t3 - t2) * h * M[i + 1];
};
const TABLE = linted("r5", Array.from({ length: 346 }, (_, F) => {
  const n = nAt(F / beat), day = Math.max(0, Math.min(1, (n - 8.6) / 10.5)), s = day * day * (3 - 2 * day);
  return { ...knobStep(0.08 * Math.pow(1.5, n), N_END), hour: 7 + (18.9 - 7) * s };
}));
export default { id: "r5", frames: 335, setup: enter("home", null, TABLE, 7), pageSetup: hideAvatarNear, frame: tableFrame };
