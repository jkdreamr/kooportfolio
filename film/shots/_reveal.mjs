// Shared set-up for the `reveal` sequence (r1-r7): real rooms and landmarks of the site at hour 23.
// Everything here drives the app through its own QA handles; nothing is added to the world.
const HOUR = 23;
// Node side, before time is frozen: switch world, hold the hour, enter the room and wait for its baked mesh.
export const enter = (world, scene, cam0 = null, hour = HOUR) => async (page) => {
  await page.evaluate(installNoVoid);
  await page.evaluate(installSteps);
  await page.evaluate(([w, h]) => { window.__hour0 = h; __film.hour(h); __film.world(w); }, [world, hour]);
  await page.waitForFunction((w) => __film.G().world === w && __film.G().scene === "hub", world, { timeout: 600000 });
  await page.waitForTimeout(world === "home" ? 4000 : 25000);
  // The warm-up frames after the freeze are drawn from the shot's first camera, so nothing compiles or loads on frame 0.
  if (cam0) await page.evaluate((c) => { window.__cam0 = c; }, { pos: cam0.pos, target: cam0.target, fov: cam0.fov, roll: cam0.roll });
  if (!scene) return;
  await page.evaluate((s) => __film.go(s), scene);
  await page.waitForFunction(([w, s]) => __film.G().scene === s && !!__qa.scene.getObjectByName(`interior-${w}-${s}-baked`), [world, scene], { timeout: 600000 });
  await page.waitForTimeout(12000);
};
// Page side: the cutaway rooms are a floor (x +-17.3, z +-20.3) in a dark void with no ceiling. `__noVoid()` tilts the
// frame's camera down just far enough that the top edge and both top corners still land on that floor.
export const installNoVoid = `window.__noVoid = (X = 16.9, Z = 19.9) => {
  const c = __film.cam; if (!c || !c.pos) return;
  const [px, py, pz] = c.pos, tv = Math.tan((c.fov * Math.PI) / 360), th = (tv * 16) / 9, roll = Math.abs(c.roll || 0);
  let hx = c.target[0] - px, hz = c.target[2] - pz; const hl = Math.hypot(hx, hz); hx /= hl; hz /= hl;
  let pitch = Math.atan2(py - c.target[1], hl);
  const ok = () => {
    const f = [hx * Math.cos(pitch), -Math.sin(pitch), hz * Math.cos(pitch)], r = [-hz, 0, hx], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    for (const sr of [roll, -roll]) for (const sx of [-1, 0, 1]) {
      const R = r.map((v, i) => v * Math.cos(sr) + u[i] * Math.sin(sr)), U = u.map((v, i) => u[i] * Math.cos(sr) - r[i] * Math.sin(sr));
      const d = f.map((v, i) => v + U[i] * tv + R[i] * th * sx);
      if (d[1] > -1e-3) return false;
      const k = py / -d[1];
      if (Math.abs(px + d[0] * k) > X || Math.abs(pz + d[2] * k) > Z) return false;
    }
    return true;
  };
  let n = 0; while (!ok() && n++ < 400) pitch += 0.002;
  const L = 4; c.target = [px + hx * Math.cos(pitch) * L, py - Math.sin(pitch) * L, pz + hz * Math.cos(pitch) * L];
};`;
// Page side: the doorknob zoom shared by r4 (in) and r5 (out). The knob is the kitchen front door's on Home; the lens
// sits on a corner of its sunlit left rim (the knob is a low-poly ball) so the closest frames show a brass edge against the door, not a flat field of colour.
// `__knobCam(width, azimuth, elevation, target)` frames a view `width` metres wide (35 deg lens; closer than 0.3 m it
// stays put and narrows the lens instead, so the camera never enters the knob). `__step(n)` is step n of r5:
// width 0.02 m x 1.5^n, swinging square to the door, rising, and re-aiming knob > door > house > island.
export const installSteps = `
window.__knob = { K: [-10.415, 1.705, -7.625], E: [-10.4637, 1.7083, -7.5936], D: [-11, 1.35, -7.65], H: [-11, 2.8, -7.7], C: [0, 0, -16], az: 0.58, el: 0.26 };
window.__knobCam = (w, az, el, tg) => {
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  let d = w / 1.121, fov = 35;
  if (d < 0.3) { fov = (Math.atan((w / 0.6) * (9 / 16)) * 360) / Math.PI; d = 0.3; }
  return { pos: tg.map((v, i) => v + dir[i] * d), target: tg, fov };
};
window.__step = (n) => {
  const k = __knob, sm = (a, b) => { const x = Math.max(0, Math.min(1, (n - a) / (b - a))); return x * x * (3 - 2 * x); };
  const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
  const tg = mix(mix(mix(mix(k.E, k.K, sm(2, 5)), k.D, sm(8, 12)), k.H, sm(12, 14.5)), k.C, sm(15, 22));
  // drops under the door's awning, squares up to the door, then climbs over the roofs across the street
  return __knobCam(0.02 * Math.pow(1.5, n), k.az * (1 - sm(5, 12)), k.el - 0.14 * sm(5, 9) + 0.61 * sm(9, 22), tg);
};`;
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
// A straight eased move between two camera states over the shot (plus handles).
export const move = (frames, a, b, extra = {}) => {
  const T = frames / 60, H = 8 / 60, lerp = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
  // The out-point key is not the end of the path: the move carries on through the 8 handle frames at the same pace.
  const u = (T + H) / T;
  return { keys: [
    { t: 0, pos: a.pos, target: a.target, fov: a.fov, ...extra },
    { t: T + H, pos: lerp(a.pos, b.pos, u), target: lerp(a.target, b.target, u), fov: a.fov + (b.fov - a.fov) * u, ...extra },
  ] };
};
// v2 flight: constant speed from frame 0 through the out point and the 8 handle frames, along a spline through
// `pts` ([{ p, look?, roll? (degrees), fov?, pitch? }]). Without `look` a key looks at the point `ahead` metres down the path.
// `pitch` (degrees below the horizon, per key or for the whole path) keeps only the heading of `look` and sets the tilt
// itself: in the cutaway rooms the top of frame must stay below the horizon or the void above the walls shows.
// With `tail` (one more key) the path through `pts` takes exactly `frames` and the tail is reached at the end of the handles.
export const fly = (frames, pts, { fov = 55, ahead = 6, tail = null, pitch = null } = {}) => {
  const T = (tail ? frames : frames + 8) / 60, d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k])));
  const at = (s) => {
    let i = 1; while (i < pts.length - 1 && d[i] < s) i++;
    const u = (s - d[i - 1]) / (d[i] - d[i - 1]);
    return pts[i - 1].p.map((v, k) => v + (pts[i].p[k] - v) * u);
  };
  const aim = (k, i) => {
    const to = k.look ?? at(d[i] + ahead), tilt = k.pitch ?? pitch;
    if (tilt == null) return to;
    const h = Math.hypot(to[0] - k.p[0], to[2] - k.p[2]), L = 4;
    return [k.p[0] + ((to[0] - k.p[0]) / h) * L, k.p[1] - Math.tan((tilt * Math.PI) / 180) * L, k.p[2] + ((to[2] - k.p[2]) / h) * L];
  };
  const keys = pts.map((k, i) => ({ t: (T * d[i]) / d[d.length - 1], pos: k.p, target: aim(k, i), fov: k.fov ?? fov, roll: ((k.roll ?? 0) * Math.PI) / 180 }));
  if (tail) keys.push({ t: T + 8 / 60, pos: tail.p, target: tail.look, fov: tail.fov ?? fov, roll: 0 });
  return { rest: false, keys };
};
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
