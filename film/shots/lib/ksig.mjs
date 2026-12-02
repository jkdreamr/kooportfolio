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

// ---- Treatment v2: first-person fly-through (reference: "Right Up Our Alley", one take through thresholds) ----
// keys: one position per beat (key i is where the camera is on kick i), plus one past the handle.
// Position is a Catmull-Rom spline through the keys. Inside each beat the time is warped (fast off the kick,
// slower into the next), so speed snaps up on every kick. The camera looks down its own path (`look` beats
// ahead), banks into turns and takes a short roll kick on each beat, alternating sides.
const cr = (p0, p1, p2, p3, t) => p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
export function flyTable({ keys, frames, fov = 58, look = 0.55, punch = 1.5, bank = 0.5, kickRoll = 0.07, aim, near = 0.1, far = 3000 }) {
  const P = (s) => { const n = keys.length - 1, c = Math.max(0, Math.min(n - 1e-6, s)), i = Math.floor(c), g = (j) => keys[Math.max(0, Math.min(n, j))]; const p = cr(g(i - 1), g(i), g(i + 1), g(i + 2), c - i); if (s > n) { const d = cr(g(n - 2), g(n - 1), g(n), g(n), 1).map((v, k) => v - cr(g(n - 2), g(n - 1), g(n), g(n), 0.99)[k]); return p.map((v, k) => v + d[k] * (s - n) * 100); } return p; };
  const S = (f) => { const b = f / BEAT, i = Math.floor(b), p = b - i; return i + 1 - (1 - p) ** punch; };
  const n = frames + HANDLE, table = [];
  for (let f = 0; f < n; f++) {
    const s = S(f), pos = P(s), ahead = P(s + look), far2 = P(s + look * 2);
    let target = ahead;
    if (aim) { const k = Math.max(0, Math.min(1, (f - aim.from) / (aim.to - aim.from))), e = k * k * (3 - 2 * k); target = ahead.map((v, j) => v + (aim.at[j] - v) * e); }
    // bank: signed turn of the heading over the look-ahead, in the ground plane
    const a = [ahead[0] - pos[0], ahead[2] - pos[2]], b = [far2[0] - ahead[0], far2[2] - ahead[2]];
    const turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    const into = f - Math.floor(f / BEAT) * BEAT, side = Math.floor(f / BEAT) % 2 ? -1 : 1;
    const kick = side * kickRoll * Math.min(1, (into + 1) / 2) * Math.exp(-into / 7);
    const roll = Math.max(-0.45, Math.min(0.45, -bank * turn)) + kick;
    table.push([...pos, ...target, fov, roll].map((v) => +v.toFixed(5)));
  }
  // smooth the bank so it leans in and out instead of stepping
  for (let pass = 0; pass < 3; pass++) for (let f = 1; f < n - 1; f++) table[f][7] = +(0.25 * table[f - 1][7] + 0.5 * table[f][7] + 0.25 * table[f + 1][7]).toFixed(5);
  return { table, near, far };
}
