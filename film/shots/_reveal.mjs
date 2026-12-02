// Shared set-up for the `reveal` sequence (r1-r7): real rooms and landmarks of the site at hour 23.
// Everything here drives the app through its own QA handles; nothing is added to the world.
const HOUR = 23;
// Node side, before time is frozen: switch world, hold the hour, enter the room and wait for its baked mesh.
export const enter = (world, scene) => async (page) => {
  await page.evaluate(([w, h]) => { __film.hour(h); __film.world(w); }, [world, HOUR]);
  await page.waitForFunction((w) => __film.G().world === w && __film.G().scene === "hub", world, { timeout: 600000 });
  await page.waitForTimeout(world === "home" ? 4000 : 25000);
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
  __film.run(20);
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
