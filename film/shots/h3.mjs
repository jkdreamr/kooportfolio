// h3: ONE arc at h2's exit speed (12.6 units/s), starting on h2's exit heading (due north) so the h2/h3 cut is a matched
// cut: in over the south rim, across the green and the second street past the walking villagers, close along a house wall,
// across the main street and into the theater's real doors, having turned 30 degrees left (8 deg/s, one way).
// Film-only correction (owner allowed, capture time only): the two door leaves and their centre strip are baked into the
// theater mesh; their vertices are swung about the hinges so the doors open as the camera arrives. The last frames are
// the dark panel behind the doors, which hides the join into h4.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { steady, check } from "../harness/steady.mjs";
const frames = 223, END = [-24, 1.85, -20.98], TURN = Math.PI / 6, LEN = 46.8, R = LEN / TURN, Y0 = 2.5;
// Arc from heading 0 (north, -z) turning left to -30 degrees at END; a waypoint every 1/12 of the arc.
const ARC = Array.from({ length: 13 }, (_, i) => { const th = (TURN * i) / 12; return [END[0] + R * (Math.cos(th) - Math.cos(TURN)), Y0 + ((END[1] - Y0) * i) / 12, END[2] + R * (Math.sin(TURN) - Math.sin(th))]; });
export const TAB = steady(ARC, { frames, fov: 55, ahead: 8, smooth: 0, handles: 8 });
export const LINT = check(TAB, 60, undefined, "h3");
const DOOR = `{ const T = await import("/node_modules/three/build/three.module.js"); let m = null; window.__qa.scene.traverse((o) => { if (o.name === "MovieTheaterBuilding-baked") m = o; }); if (!m) throw new Error("no theater mesh");
  m.updateWorldMatrix(true, false); const p = m.geometry.attributes.position, v = new T.Vector3(), inv = m.matrixWorld.clone().invert(), w = [], e = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < 0.55 || v.y > 3.25 || v.z < -21.14 || v.z > -20.94) continue;
    if (v.x > -25.33 && v.x < -23.93) w.push([i, v.x, v.y, v.z]); else if (v.x > -23.89 && v.x < -22.67) e.push([i, v.x, v.y, v.z]); }
  if (w.length !== 48 || e.length !== 24) throw new Error("door vertices " + w.length + " " + e.length);
  m.frustumCulled = false; window.__h3 = { open(a) { for (const [list, hx, s] of [[w, -25.32, 1], [e, -22.68, -1]]) { const c = Math.cos(a * s), sn = Math.sin(a * s);
    for (const [i, x, y, z] of list) { const dx = x - hx, dz = z + 21.09; v.set(hx + dx * c - dz * sn, y, -21.09 + dx * sn + dz * c).applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); } } p.needsUpdate = true; } }; }`;
const T0 = 2.3, T1 = 3.3, OPEN = (100 * Math.PI) / 180;
export default homeShot({
  id: "h3", frames, hours: [6.3, 6.7], near: 0.1, warm: 20, extraSetup: DOOR,
  extraFrame: `{ const u = Math.max(0, Math.min(1, (t - ${T0}) / ${T1 - T0})); window.__h3.open(${OPEN} * u * u * (3 - 2 * u)); } ` + flightFrames((f) => TAB[Math.min(TAB.length - 1, f)], 0, frames, 8),
});
