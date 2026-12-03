// Shared set-up for the `reveal` sequence (r1-r7): real rooms and landmarks of the site at hour 23.
// Everything here drives the app through its own QA handles; nothing is added to the world.
import { steady, check } from "../harness/steady.mjs";
import { installFixes } from "./_fixes.mjs";
const HOUR = 23;
// Node side, before time is frozen: switch world, hold the hour, enter the room and wait for its baked mesh.
// `table` is the shot's camera, one entry per 60 fps frame (see `tableFrame`).
export const enter = (world, scene, table, hour = HOUR) => async (page) => {
  const cam0 = table[0];
  await page.evaluate((tb) => { window.__table = tb; }, table);
  await page.evaluate(([w, h]) => { window.__hour0 = h; __film.hour(h); __film.world(w); }, [world, hour]);
  await page.waitForFunction((w) => __film.G().world === w && __film.G().scene === "hub", world, { timeout: 600000 });
  await page.waitForTimeout(world === "home" ? 4000 : 25000);
  // The warm-up frames after the freeze are drawn from the shot's first camera, so nothing compiles or loads on frame 0.
  await page.evaluate((c) => { window.__cam0 = c; }, { pos: cam0.pos, target: cam0.target, quat: cam0.quat, fov: cam0.fov, roll: 0 });
  await page.evaluate(installFixes);
  if (!scene) { if (world === "home") await page.evaluate(() => __brassKnob()); return; }
  await page.evaluate((s) => __film.go(s), scene);
  await page.waitForFunction(([w, s]) => __film.G().scene === s && !!__qa.scene.getObjectByName(`interior-${w}-${s}-baked`), [world, scene], { timeout: 600000 });
  await page.waitForTimeout(12000);
  await page.evaluate((n) => { window.__shellRoot = n; return __roomShell(n); }, `interior-${world}-${scene}-baked`); // film-only walls and ceiling
};
// Page side, after the freeze: keep the hour held and hide the avatar with its blue arrow and marker (3D, not DOM).
// It also waits for the app's render loop to re-register on the virtual clock: the first stepped frame after the
// freeze otherwise runs no callbacks and the harness grabs an empty canvas as frame 0.
export async function hideAvatar() {
  __film.hour(window.__hour0 ?? 23);
  while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
  __film.hooks.push(() => {
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    if (__film.cam) { __film.cam.near = 0.25; __film.cam.far = 4000; } // the app camera keeps a far-out near plane
  });
  if (window.__cam0) __film.cam = window.__cam0;
  __film.run(40);
}
// Page side: hide the avatar; the near plane follows the distance to the target so macro frames stay clean.
export async function hideAvatarNear() {
  __film.hour(window.__hour0 ?? 23);
  while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
  __film.hooks.push(() => {
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    const c = __film.cam;
    if (c && c.pos) { const d = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]); c.near = Math.max(0.004, Math.min(0.3, d * 0.3)); c.far = Math.max(4000, d * 8); }
  });
  if (window.__cam0) __film.cam = window.__cam0;
  __film.run(40);
}

// ---- Cameras. Every shot is a table of { pos, target, fov, roll: 0, hour? } per 60 fps frame, built here in Node,
// linted with the shared rig's check() (no roll, yaw under 40 deg/s, heading never turns back) and played by tableFrame.
export function tableFrame(t) {
  const T_ = window.__table, X_ = Math.max(0, Math.min(T_.length - 1.001, t * 60)), i_ = Math.floor(X_), u_ = X_ - i_, a_ = T_[i_], b_ = T_[i_ + 1], L_ = (p, q) => p.map((v, n) => v + (q[n] - v) * u_);
  const c = { pos: L_(a_.pos, b_.pos), target: L_(a_.target, b_.target), quat: a_.quat && L_(a_.quat, b_.quat), fov: a_.fov + (b_.fov - a_.fov) * u_, hour: a_.hour }; // sub-frame time: the motion blur samples between table entries
  __film.cam = { pos: c.pos, target: c.target, quat: c.quat, fov: c.fov, roll: 0 };
  if (c.hour != null) __film.hour(c.hour);
}
// A flight on the shared rig: `way` is a straight line (2 points) or one arc (3), the lens looks along the travel
// tilted `pitch` degrees further down. Speed is constant, or follows `ease` (progress 0..1 -> 0..1).
export function flight(id, frames, way, { fov = 50, pitch = 0, smooth = way.length > 2 ? 0.35 : 0, ahead = 8, ease = null } = {}) {
  return linted(id, steady(way, { frames, fov, smooth, pitch: (pitch * Math.PI) / 180, ahead, ease }));
}
// A straight constant-speed move from `a` to `b` with the lens on one fixed heading that need not be the direction
// of travel (a push with a constant diagonal, or a lateral track). `yaw` is degrees from -z towards +x, `pitch` is
// degrees below the horizon, either a number or [start, end] for one steady tilt.
export function track(id, frames, a, b, { yaw, pitch = 0, fov = 50 }) {
  const rad = Math.PI / 180, table = Array.from({ length: frames + 11 }, (_, f) => {
    const u = f / frames, pos = a.map((v, i) => v + (b[i] - v) * u), p = (Array.isArray(pitch) ? pitch[0] + (pitch[1] - pitch[0]) * u : pitch) * rad;
    return { pos, target: [pos[0] + Math.sin(yaw * rad) * 8, pos[1] - Math.tan(p) * 8, pos[2] - Math.cos(yaw * rad) * 8], fov, roll: 0 };
  });
  return linted(id, table);
}
// Relay push [launch films, device 1; MacBook Pro 22.87-25.87]: a straight level line down -z at one object, at
// constant acceleration from `v0` to `v1` m/s, ending on the frame where the object (`width` m wide, front face at
// `face` = [x, y, z]) fills 60% of the frame's width. Every station has the same heading, pitch and lens, so the
// horizon sits at the same height across the cuts, and each starts at the speed the one before it ended on.
export const RELAY_FOV = 50, RELAY_HALF = Math.tan((RELAY_FOV * Math.PI) / 360) * (16 / 9); // half-width of the view per metre of distance
export function relay(id, frames, face, width, v0, v1) {
  const T = frames / 60, len = ((v0 + v1) / 2) * T, stop = width / (0.6 * 2 * RELAY_HALF);
  const end = [face[0], face[1], face[2] + stop], ease = (u) => (v0 * u + ((v1 - v0) * u * u) / 2) / ((v0 + v1) / 2);
  return flight(id, frames, [[end[0], end[1], end[2] + len], end], { fov: RELAY_FOV, ease });
}
export function linted(id, table, limits = {}) {
  const m = check(table, 60, limits, id);
  if (process.env.FILM_LINT) console.log("check", id, JSON.stringify(m));
  return table;
}
// The doorknob zoom shared by r4 (in) and r5 (out). The knob is the kitchen front door's on Home. The lens sits on one
// fixed bearing (azimuth 0.58 rad off the door's normal) for both shots, so it never pans: it only moves along its own
// axis, tilts, and re-aims. It starts on a corner of the knob's sunlit left rim (the knob is a low-poly ball) so the
// closest frames show a brass edge against the door, not a flat field of colour.
// knobCam(width, elevation, target) frames a view `width` metres wide (35 deg lens; closer than 0.3 m it stays put
// and narrows the lens instead, so the camera never enters the knob).
const KNOB = { K: [-10.415, 1.705, -7.625], E: [-10.4637, 1.7083, -7.5936], D: [-11, 1.35, -7.65], H: [-11, 2.8, -7.7], C: [0, -14, -16], az: 0.58, el: 0.26 };
export function knobCam(w, el, tg) {
  const dir = [Math.sin(KNOB.az) * Math.cos(el), Math.sin(el), Math.cos(KNOB.az) * Math.cos(el)];
  let d = w / 1.121, fov = 35;
  if (d < 0.3) { fov = (Math.atan((w / 0.6) * (9 / 16)) * 360) / Math.PI; d = 0.3; }
  return { pos: tg.map((v, i) => v + dir[i] * d), target: tg, fov, roll: 0 };
}
// View `w` metres wide on the way back from the knob: re-aims knob > door > house > island, dips under the door's
// awning, then climbs over the roofs.
export function knobStep(w, nEnd = 22) {
  const k = KNOB, n = Math.log(w / 0.02) / Math.log(1.5);
  const sm = (a, b) => { const x = Math.max(0, Math.min(1, (n - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
  const tg = mix(mix(mix(mix(k.E, k.K, sm(2, 5)), k.D, sm(8, 12)), k.H, sm(12, 14.5)), k.C, sm(15, nEnd));
  return knobCam(w, k.el - 0.14 * sm(5, 9) + 0.61 * sm(9, nEnd), tg);
}
