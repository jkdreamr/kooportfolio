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
// Position is a Catmull-Rom spline through the keys. Speed along the path is constant (no per-beat speed changes: they read as pauses). The camera looks down its own path (`look` beats
// ahead), banks into turns and takes a short roll kick on each beat, alternating sides.
const cr = (p0, p1, p2, p3, t) => p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
export function flyTable({ keys, frames, fov = 58, look = 3.2, bank = 0.5, kickRoll = 0.045, aim, near = 0.1, far = 3000 }) {
  const P = (s) => { const n = keys.length - 1, c = Math.max(0, Math.min(n - 1e-6, s)), i = Math.floor(c), g = (j) => keys[Math.max(0, Math.min(n, j))]; const p = cr(g(i - 1), g(i), g(i + 1), g(i + 2), c - i); if (s > n) { const e = cr(g(n - 2), g(n - 1), g(n), g(n), 0.98); return p.map((v, k) => v + ((v - e[k]) / 0.02) * (s - n)); } return p; };
  // Constant speed along the path (arc-length timing): the out point lands on key n-1, handles carry on at the same speed.
  const N = 4000, last = keys.length - 1, L = [0]; let prev = P(0);
  for (let i = 1; i <= N; i++) { const q = P((i / N) * last); L.push(L[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2])); prev = q; }
  const outLen = L[Math.round(((last - 1) / last) * N)];
  const D = (f) => (outLen * f) / frames;
  const S = (f, plus = 0) => { const raw = D(f) + plus; if (raw > L[N]) return last + ((raw - L[N]) / (L[N] - L[N - 1])) / N * last; const d = raw; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m; else hi = m; } return ((lo + (d - L[lo]) / Math.max(1e-9, L[hi] - L[lo])) / N) * last; };
  const n = frames + HANDLE, table = [];
  for (let f = 0; f < n; f++) {
    const pos = P(S(f)), ahead = P(S(f, look)), far2 = P(S(f, look * 2));
    let target = ahead;
    if (aim) { const k = Math.max(0, Math.min(1, (f - aim.from) / (aim.to - aim.from))), e = k * k * (3 - 2 * k); target = ahead.map((v, j) => v + (aim.at[j] - v) * e); }
    // bank: signed turn of the heading over the look-ahead, in the ground plane
    const a = [ahead[0] - pos[0], ahead[2] - pos[2]], b = [far2[0] - ahead[0], far2[2] - ahead[2]];
    const turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    const into = f - Math.floor(f / BEAT) * BEAT, side = Math.floor(f / BEAT) % 2 ? -1 : 1;
    const x = into / BEAT, kick = side * kickRoll * 5 * x * Math.exp(1 - 5 * x);
    const roll = Math.max(-0.45, Math.min(0.45, -bank * turn)) + kick;
    table.push([...pos, ...target, fov, roll].map((v) => +v.toFixed(5)));
  }
  // low-pass the look target (binomial, about a quarter second) so the heading never snaps
  for (let pass = 0; pass < 24; pass++) { const c = table.map((r) => r.slice(3, 6)); for (let f = 1; f < n - 1; f++) for (let k = 0; k < 3; k++) table[f][3 + k] = +(0.25 * c[f - 1][k] + 0.5 * c[f][k] + 0.25 * c[f + 1][k]).toFixed(5); }
  // smooth the bank so it leans in and out instead of stepping
  for (let pass = 0; pass < 10; pass++) for (let f = 1; f < n - 1; f++) table[f][7] = +(0.25 * table[f - 1][7] + 0.5 * table[f][7] + 0.25 * table[f + 1][7]).toFixed(5);
  return { table, near, far };
}
