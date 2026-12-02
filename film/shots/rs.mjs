// Ring chain, Home lane run: ONE straight, level line north up the east lane (the descent's heading), close behind ONE walking
// villager, the reader, on his leg from [17.4, -8.3] to [17.4, -16.1] (1.2 units/s). The camera is tied to him: it starts G0
// behind the gold disc on his back and closes at a constant CLOSE units/s, so it travels at his pace + CLOSE = 1.8 units/s
// (1.5x his pace). The disc's centre is the frame centre for the whole run; its flat gold fills the lens on the last frames.
// The disc is small (radius 0.2, at his back) so he reads as a walking figure for the whole run; the lens is at disc height (0.8).
// It opens 0.08 short of the red cloth banner (the cover from the descent, _ring.mjs BANNER): flat cloth on frame 0 only.
// FILM-ONLY PROPS (capture time only): the banner, and the gold 12-sided disc with a dark rim carried on the reader's back.
// The villagers only walk if the world is pre-run in two parts (20 s by homeShot, then EXTRA s here); EXTRA puts the reader at
// the start of that leg (film/scout/npcall.mjs). He then stands for about 49 frames (30 fps) once the shot's frames start, so the
// shot has LEAD frames (60 fps count) ahead of the film frames: render --from 60 --to 156 at 30 fps. preroll makes every resumed
// render step from frame 0, because the camera is tied to his live position. The banner is placed on the first film frame.
import { homeShot } from "./_home.mjs";
import { check } from "../harness/steady.mjs";
import { GOLD, BANNER } from "./_ring.mjs";
export const frames = 192, LEAD = 120, HOLD = 2, PACE = 1.2, CLOSE = 0.6, V = PACE + CLOSE, EXTRA = 29.8, X = 17.4, Y = 0.8, R = 0.2, BACK = 0.3;
const G1 = 0.15, G0 = G1 + (CLOSE * (frames - HOLD)) / 60, Z0 = -8.8 + BACK + G0;
// Nominal table (reader at exactly PACE) for the lint; the render reads his live position.
export const TAB = Array.from({ length: frames + 9 }, (_, f) => { const z = Z0 - (V * Math.min(f, frames - HOLD)) / 60; return { pos: [X, Y, z], target: [X, Y, z - 8], fov: 55, roll: 0 }; });
export const LINT = check(TAB, 60, undefined, "rs");
const SETUP = `{ const T = await import("/node_modules/three/build/three.module.js"); const S = window.__qa.scene, flat = (c) => new T.MeshBasicMaterial({ color: c, toneMapped: false });
  const g = new T.Group(); g.name = "film-back-disc"; const d = new T.Mesh(new T.CircleGeometry(${R}, 12), flat("${GOLD}")); const rim = new T.Mesh(new T.CircleGeometry(${R + 0.03}, 12), flat("#1f3338")); rim.position.z = -0.01; g.add(d, rim); S.add(g);
  const m = await import("/src/game/core/npcState.ts"); window.__rd = { e: m.activeNpcCrowd("home").find((e) => e.npc.id === "reader"), g }; }`;
const FRAME = `{ const r = window.__rd, a = r.e.actor, F = t * 60 - ${LEAD}, u = Math.max(0, Math.min(1, F / ${frames - HOLD})), zd = a.z + ${BACK}, z = zd + ${G0} + ${G1 - G0} * u;
  r.g.position.set(a.x, ${Y}, zd); window.__film.cam = { pos: [a.x, ${Y}, z], target: [a.x, ${Y}, z - 8], fov: 55, roll: 0 };
  if (!r.b) { r.b = window.__qa.scene.getObjectByName("film-banner"); r.b.visible = false; } if (F >= 0 && !r.b.visible) { r.b.visible = true; r.b.position.set(a.x, ${Y}, z - 0.08); } }`;
export default homeShot({ id: "rs", frames: frames + LEAD, preroll: 100000, hours: [6.3, 6.7], near: 0.03, warm: 20,
  extraSetup: `home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) window.__film.step(1000 / 30); home.skip = false; ` + SETUP + "; " + BANNER([X, Y, +(Z0 - 0.08).toFixed(3)], [0, 0, -1]), extraFrame: FRAME });
