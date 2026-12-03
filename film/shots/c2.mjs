// c2 (84 f, 3 beats): #12, screen to screen. Cognition office (Korea), lens fixed square to the monitor wall, level.
// Starts where the right-hand Devin monitor (2.39 x 0.99 m) fills the frame top to bottom, at rest; one arc out to about 3.5 m and across to the left-hand monitor, ending (table frame 82) where
// that one fills the frame, at rest again. The assembly lays the Writing shot on the first
// screen and the Beat Lab run-up on the second (see _v5.py).
import { enter, hideAvatar, linted, tableFrame } from "./_reveal.mjs";
// the picture area is the monitor less a 5 cm bezel all round (PIC in _tables.mjs)
export const SCREEN = { c: [-0.05, 2.38, 10.88], w: 2.39, h: 0.99 }, SCREEN2 = { c: [-4.15, 2.38, 10.88], w: 2.39, h: 0.99 };
const N = 140, BEZEL = 0.05, D0 = (SCREEN.h - 2 * BEZEL) / 2 / Math.tan((50 * Math.PI) / 360), ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// Frame 0: the first monitor's picture (the moon's cream, which is the typewriter sheet) fills the frame. Straight back,
// already moving: the bezel is in on all four sides within 6 preview frames, then a slow drift while the sheet is typed
// on the screen; from f208 one arc across to the second monitor, ending (f332) at rest where it fills the frame.
export const TABLE = linted("c2", Array.from({ length: N + 11 }, (_, f) => {
  const x = Math.max(0, (f - 36) / (N - 36)), s = 0, pull = 0.62 * (1 - x * x) - 1.42 * Math.exp(-f / 9); // starts inside the picture (the moon's disc overfills the frame), eases out over about 12 preview frames; // the film's one pull-back, straight, then forward again on the same line into the screen: it fills the frame again on table frame N
  const g = pull * (1 - ss(s)) + 0.75 * 16 * s * s * (1 - s) * (1 - s);
  const p = [SCREEN.c[0] + (SCREEN2.c[0] - SCREEN.c[0]) * s, SCREEN.c[1], SCREEN.c[2] + D0 * Math.exp(g)];
  return { pos: p, target: [p[0], p[1], p[2] - 8], fov: 50, roll: 0 };
}));
export default { id: "c2", frames: N, setup: enter("korea", "cognition", TABLE), pageSetup: hideAvatar, frame: tableFrame };
