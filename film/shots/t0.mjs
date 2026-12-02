// t0 (56 f, 2 beats) RING CHAIN, reveal IN: writing room (Home). Starts with the sheet in the typewriter (1.55 m wide,
// at [0, 2.53, -4.42]) filling the lens (white, graded to #F4F1EA in the edit) and pulls straight back from it, level,
// at one constant rate (0.3 m to 6 m), no ease-in.
import { enter, hideAvatar, linted, tableFrame } from "./_reveal.mjs";
const P = [0, 2.6, -4.4], N = 56;
const TABLE = linted("t0", Array.from({ length: N + 11 }, (_, f) => {
  const d = 0.3 * Math.pow(6 / 0.3, f / (N - 1));
  return { pos: [P[0], P[1], P[2] + d], target: P, fov: 50, roll: 0 };
}));
export default { id: "t0", frames: N, setup: enter("home", "writing", TABLE), pageSetup: hideAvatar, frame: tableFrame };
