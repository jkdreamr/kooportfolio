import { steady, check } from "../../harness/steady.mjs";
// Shared code for the Kappa Sigma sequence (k1, k2).
// The camera rides a spline, but its speed along the spline is cut to the 129 BPM kick: one surge per beat
// (27.907 frames at 60 fps), decaying until the next one. The per-frame cameras are precomputed here in Node
// and baked into the page-side frame function, so the page needs no helper code.
import { cameraPath } from "../../harness/camera.mjs";
export const BEAT = (60 * 60) / 129; // frames at 60 fps
export const HANDLE = 8;

// keys: [{ u, pos, target, fov, roll }] with u in 0..1 (path progress, not time).
// base(x): slow speed envelope over x = frame / frames (may exceed 1 in the handle). kick: surge size.
export function beatTable({ keys, frames, base, kick = 1, floor = 0.45, decay = 3.2, near = 0.15, far = 3000 }) {
  const at = cameraPath({ keys: keys.map((k) => ({ ...k, t: k.u })), rest: false });
  const n = frames + HANDLE, w = [];
  for (let f = 0; f < n; f++) {
    const phase = (f % BEAT) / BEAT, into = f - Math.floor(f / BEAT) * BEAT;
    const attack = Math.min(1, (into + 1) / 3); // three-frame attack so the surge is a push, not a jump
    const prev = Math.exp(-decay); // level left over from the previous beat
    const pulse = prev + (Math.exp(-decay * phase) - prev) * attack + (1 - attack) * 0;
    w.push(base(f / frames) * (floor + kick * pulse));
  }
  const total = w.reduce((a, b) => a + b, 0), table = [];
  let acc = 0;
  for (let f = 0; f < n; f++) {
    const c = at(acc / total);
    table.push([...c.pos, ...c.target, c.fov, c.roll].map((v) => +v.toFixed(5)));
    acc += w[f];
  }
  return { table, near, far };
}

// The app re-shows the "you are here" arrow every frame and remounts it when the avatar sits, so it is hidden
// by mesh, every frame.
const HIDE_ARROW = `__qa.scene.traverse((o) => { if (o.name === "player-location-arrow") o.traverse((m) => { if (m !== o) m.visible = false; }); });`;

// Page-side frame function with the camera table inlined. `extra` is JS source run after the camera is set;
// it sees t, f, fps, i (60 fps frame index) and beat (frames per beat).
export function frameFn({ table, near, far }, extra = "") {
  return new Function("t", "f", "fps", `
    const T = ${JSON.stringify(table)};
    const i = Math.max(0, Math.min(T.length - 1, Math.round(t * 60))), c = T[i], beat = ${BEAT};
    window.__film.cam = { pos: [c[0], c[1], c[2]], target: [c[3], c[4], c[5]], fov: c[6], roll: c[7], near: ${near}, far: ${far} };
    ${HIDE_ARROW}
    ${extra}
  `);
}

// Node side, before time is frozen: Stanford at 22:00.
export async function stanfordNight(page) {
  await page.evaluate(() => { __film.world("stanford"); __film.hour(22); });
  await page.waitForFunction(() => __film.G().world === "stanford" && !__film.G().traveling, null, { timeout: 600000 });
  await page.waitForTimeout(12000);
}

// Page-side setup run once after time is frozen. The first frame drawn after the freeze comes out blank white,
// and LODs and culling follow the camera, so the opening camera is held for `warm` throwaway frames first.
// `hidden` names scene objects whose meshes are switched off (the app re-shows the arrow group itself every
// frame, so its meshes are hidden instead). `before` / `after` are JS source run before / after the warm-up.
export function setupFn({ table, near, far }, { before = "", hidden = ["player-location-arrow"], warm = 40, after = "" } = {}) {
  const c = table[0];
  const AsyncFunction = (async () => {}).constructor;
  const hide = `for (const n of [${hidden.map((n) => JSON.stringify(n)).join(", ")}]) __qa.scene.getObjectByName(n)?.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.visible = false; });`;
  return new AsyncFunction(`
    ${before}
    ${hide}
    window.__film.cam = { pos: [${c[0]}, ${c[1]}, ${c[2]}], target: [${c[3]}, ${c[4]}, ${c[5]}], fov: ${c[6]}, roll: ${c[7]}, near: ${near}, far: ${far} };
    for (let n = 0; n < ${warm}; n++) window.__film.frame(0, 0, 1000 / 60);
    ${after}
    await window.__film.grab(); // the first canvas read-back after the freeze is the blank one; spend it here
  `);
}

// ---- Steady flight (director's camera rule): level horizon, one arc, lens along the direction of travel,
// constant speed. Built with the shared rig and checked at build time; check() throws if the shot would swing.
export function steadyTable(id, way, { frames, fov = 58, smooth = 0.5, ahead = 8, pitch = 0, near = 0.1, far = 3000 }) {
  // The rig's smoothing clamps at the ends, which would ease the speed in and out. Run it on a path extended by
  // PAD frames of straight travel at both ends and keep the middle, so the speed is constant from frame 0 to the last handle.
  const PAD = 45, seg = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  let L = 0; for (let i = 1; i < way.length; i++) L += seg(way[i], way[i - 1]);
  const ext = (a, b) => { const d = ((L / frames) * PAD) / seg(a, b); return a.map((v, i) => v + (v - b[i]) * d); };
  const long = [ext(way[0], way[1]), ...way, ext(way[way.length - 1], way[way.length - 2])];
  const rig = steady(long, { frames: frames + 2 * PAD, fov, smooth, ahead, pitch, handles: HANDLE }).slice(PAD, PAD + frames + HANDLE);
  const lint = check(rig, 60, undefined, id);
  return { table: rig.map((c) => [...c.pos, ...c.target, c.fov, 0].map((v) => +v.toFixed(5))), near, far, lint };
}
