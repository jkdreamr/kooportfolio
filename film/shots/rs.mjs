// Ring chain, Home street: ONE straight line west down the main street at 10 units/s, past the walking villagers, aimed
// from frame 0 at a gold disc that hangs over the end of the street outside the Picture House; the disc's centre is the
// frame centre for the whole run and its flat gold fills the lens for the last frames.
// FILM-ONLY PROP (capture time only): the hanging sign (gold 12-sided disc as on the theater's own poster boards, dark
// board, beam across the street). The theater's real poster discs face across the street, not down it.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { check } from "../harness/steady.mjs";
import { GOLD } from "./_ring.mjs";
export const frames = 192, HOLD = 8;
const A = [11, 1.7, -18.1], D = [-21, 3.0, -18.1], L = Math.hypot(D[0] - A[0], D[1] - A[1]), U = [(D[0] - A[0]) / L, (D[1] - A[1]) / L, 0], STOP = 0.13;
export const TAB = Array.from({ length: frames + 9 }, (_, f) => { const s = (L - STOP) * Math.min(1, f / (frames - HOLD)); const p = [A[0] + U[0] * s, A[1] + U[1] * s, A[2]];
  return { pos: p, target: [p[0] + U[0] * 8, p[1] + U[1] * 8, p[2]], fov: 55, roll: 0 }; });
export const LINT = check(TAB, 60, undefined, "rs");
const SIGN = `{ const T = await import("/node_modules/three/build/three.module.js"); const S = window.__qa.scene, flat = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
  const add = (g, c, x, y, z) => { const m = new T.Mesh(g, flat(c)); m.position.set(x, y, z); m.name = "film-sign"; S.add(m); return m; };
  add(new T.CircleGeometry(0.5, 12), "${GOLD}", ${D[0]}, ${D[1]}, ${D[2]}).rotation.y = Math.PI / 2;
  add(new T.BoxGeometry(0.06, 1.7, 1.7), "#1f3338", ${D[0]} - 0.04, ${D[1]}, ${D[2]}); add(new T.BoxGeometry(0.1, 1.86, 1.86), "#a8813c", ${D[0]} - 0.1, ${D[1]}, ${D[2]});
  add(new T.BoxGeometry(0.12, 0.12, 4.7), "#3a2a1e", ${D[0]} - 0.08, 4.25, -18.5); add(new T.BoxGeometry(0.05, 0.4, 0.05), "#3a2a1e", ${D[0]} - 0.08, 4.05, ${D[2]} - 0.6); add(new T.BoxGeometry(0.05, 0.4, 0.05), "#3a2a1e", ${D[0]} - 0.08, 4.05, ${D[2]} + 0.6); }`;
export default homeShot({ id: "rs", frames, hours: [6.3, 6.7], near: 0.05, warm: 20, extraSetup: SIGN, extraFrame: flightFrames((f) => TAB[Math.min(TAB.length - 1, f)], 0, frames, 8) });
