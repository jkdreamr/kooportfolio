// Shared set-up for the `reveal` sequence (r1-r7): real rooms and landmarks of the site at hour 23.
// Everything here drives the app through its own QA handles; nothing is added to the world.
const HOUR = 23;
// Node side, before time is frozen: switch world, hold the hour, enter the room and wait for its baked mesh.
export const enter = (world, scene, cam0 = null) => async (page) => {
  await page.evaluate(([w, h]) => { __film.hour(h); __film.world(w); }, [world, HOUR]);
  await page.waitForFunction((w) => __film.G().world === w && __film.G().scene === "hub", world, { timeout: 600000 });
  await page.waitForTimeout(world === "home" ? 4000 : 25000);
  // The warm-up frames after the freeze are drawn from the shot's first camera, so nothing compiles or loads on frame 0.
  if (cam0) await page.evaluate((c) => { window.__cam0 = c; }, { pos: cam0.pos, target: cam0.target, fov: cam0.fov, roll: cam0.roll });
  if (!scene) return;
  await page.evaluate((s) => __film.go(s), scene);
  await page.waitForFunction(([w, s]) => __film.G().scene === s && !!__qa.scene.getObjectByName(`interior-${w}-${s}-baked`), [world, scene], { timeout: 600000 });
  await page.waitForTimeout(12000);
};
// Page side, after the freeze: keep the hour held and hide the avatar with its blue arrow and marker (3D, not DOM).
// It also waits for the app's render loop to re-register on the virtual clock: the first stepped frame after the
// freeze otherwise runs no callbacks and the harness grabs an empty canvas as frame 0.
export async function hideAvatar() {
  __film.hour(23);
  while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
  __film.hooks.push(() => {
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    if (__film.cam) { __film.cam.near = 0.5; __film.cam.far = 4000; } // the app camera keeps a far-out near plane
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
// `pts` ([{ p, look?, roll? (degrees), fov? }]). Without `look` a key looks at the point `ahead` metres down the path.
// With `tail` (one more key) the path through `pts` takes exactly `frames` and the tail is reached at the end of the handles.
export const fly = (frames, pts, { fov = 55, ahead = 6, tail = null } = {}) => {
  const T = (tail ? frames : frames + 8) / 60, d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(...pts[i].p.map((v, k) => v - pts[i - 1].p[k])));
  const at = (s) => {
    let i = 1; while (i < pts.length - 1 && d[i] < s) i++;
    const u = (s - d[i - 1]) / (d[i] - d[i - 1]);
    return pts[i - 1].p.map((v, k) => v + (pts[i].p[k] - v) * u);
  };
  const keys = pts.map((k, i) => ({ t: (T * d[i]) / d[d.length - 1], pos: k.p, target: k.look ?? at(d[i] + ahead), fov: k.fov ?? fov, roll: ((k.roll ?? 0) * Math.PI) / 180 }));
  if (tail) keys.push({ t: T + 8 / 60, pos: tail.p, target: tail.look, fov: tail.fov ?? fov, roll: 0 });
  return { rest: false, keys };
};
// Page side: hide the avatar; the near plane follows the distance to the target so macro frames stay clean.
export async function hideAvatarNear() {
  __film.hour(23);
  while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
  __film.hooks.push(() => {
    __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; });
    const c = __film.cam;
    if (c && c.pos) { const d = Math.hypot(c.pos[0] - c.target[0], c.pos[1] - c.target[1], c.pos[2] - c.target[2]); c.near = Math.max(0.004, Math.min(0.3, d * 0.3)); c.far = Math.max(4000, d * 8); }
  });
  if (window.__cam0) __film.cam = window.__cam0;
  __film.run(40);
}
