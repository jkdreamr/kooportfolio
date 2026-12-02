// x1: transition #10 (film/POPUP.md), Korea day to night as a time-lapse on one street run. Main street, a straight
// line due east (+x) at constant speed, lens level and along the line. The sun drops over the first bar (the site's
// own daylight clock, 16:00 to 21:30), and the district's signs switch on in groups, one group per sixteenth note,
// each before the camera reaches it; the hour moves in sixteenth-note steps (16 steps), never as a fade; the last frames are the neon street at night.
// Film-only, at capture time: the clock is driven per frame, and each sign's own light values (the aLight vertex
// attribute of the site's sign material) are held dark until its sixteenth.
// [Ratchet & Clank 0:56-1:36]
import { koreaFlight } from "./_korea_night.mjs";

export const RUN = { speed: 10.5, height: 1.5, fov: 68 };
const FRAMES = 168, T = (FRAMES + 10) / 60, X0 = 8.5, Z = -14.4, BEAT = 27.905;
const LAPSE = { h0: 16, h1: 21.5, bar: 4 * BEAT, on0: 2 * BEAT, step: BEAT / 4, groups: 16, x0: X0 + RUN.speed * (2 * BEAT / 60) + 4, x1: X0 + RUN.speed * T + 30, z: Z, reach: 16, dark: 0.1 };
const shot = koreaFlight({
  id: "x1",
  frames: FRAMES,
  points: [[X0, RUN.height, Z], [X0 + RUN.speed * T, RUN.height, Z]],
  flight: { fov: RUN.fov, posSmooth: 0, dirSmooth: 0 },
  tick: new Function("t", "f", "fps", "k", `const L = ${JSON.stringify(LAPSE)}, F = Math.max(0, t * 60), st = k.state;
    const u = Math.min(1, Math.floor(F / L.step + 1e-6) * L.step / L.bar), h = L.h0 + (L.h1 - L.h0) * u; k.hour = h; __film.hour(h);
    if (!st.signs) { st.signs = []; const V = new __qa.scene.position.constructor();
      __qa.scene.traverse((o) => { const g = o.geometry, a = g && g.attributes.aLight; if (!o.isMesh || !a) return; o.updateWorldMatrix(true, false);
        const P = g.attributes.position, n = P.count, par = Array.from({ length: n }, (_, i) => i), find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
        const key = new Map(); for (let i = 0; i < n; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(3)).join(","); if (key.has(q)) par[find(i)] = find(key.get(q)); else key.set(q, i); }
        const idx = g.index; for (let i = 0; i < (idx ? idx.count : n); i += 3) { const [p, q, r] = [0, 1, 2].map((j) => (idx ? idx.getX(i + j) : i + j)); par[find(q)] = find(p); par[find(r)] = find(p); }
        const comp = new Map(); for (let i = 0; i < n; i++) { const c = find(i); if (!comp.has(c)) comp.set(c, { o, a, v: [], x: 0, z: 0 }); const s = comp.get(c); V.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); s.v.push([i, a.getY(i), a.getZ(i)]); s.x += V.x; s.z += V.z; }
        for (const s of comp.values()) { s.x /= s.v.length; s.z /= s.v.length; if (s.x > L.x0 && s.x < L.x1 && Math.abs(s.z - L.z) < L.reach) st.signs.push(s); } });
      st.signs.sort((p, q) => p.x - q.x); st.signs.forEach((s, i) => { s.g = Math.floor((i * L.groups) / st.signs.length); s.on = null; }); st.count = st.signs.length; }
    const dirty = new Set();
    for (const s of st.signs) { const on = F >= L.on0 + s.g * L.step; if (on === s.on) continue; s.on = on;
      for (const [i, y, z] of s.v) { s.a.setY(i, on ? y : y * L.dark); s.a.setZ(i, on ? z : 0); } dirty.add(s.a); }
    for (const a of dirty) a.needsUpdate = true;`),
});
shot.preroll = Number(process.env.KN_PRE ?? 1000); // a resumed render replays the whole shot
export default shot;
