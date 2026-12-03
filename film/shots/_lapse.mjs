// Transition #10 (film/POPUP.md), the day-to-night time-lapse, as a per-frame tick. Film-only, at capture time.
// The site's own daylight clock moves from h0 to h1 over `bar` frames in sixteenth-note steps (never a fade), or
// continuously with `smooth` (the sky then moves every sub-frame; the lights still switch on in one frame each). Every
// sign, window and light strip of the district (each connected piece of the site's sign geometry, by its aLight
// vertex attribute) inside `box` [x0, x1, z0, z1] is held unlit, then switched on in one frame: `groups` groups in
// the order of `order` (a direction in x, z), one group per sixteenth from frame `on0`. A switched-on piece is
// over-bright and tinted, and every few pieces throw a pool of colour on the paving in front (`pool`).
export const BEAT = 27.905;
export const lapse = (L) => new Function("t", "f", "fps", "k", `const L = ${JSON.stringify(L)}, F = Math.max(0, (f * 60) / fps), st = k.state, S = __qa.scene, T = window.__T;
    const u = Math.min(1, (L.smooth ? F : Math.floor(F / L.step + 1e-6) * L.step) / L.bar), h = L.h0 + (L.h1 - L.h0) * u; k.hour = h; __film.hour(h);
    if (!st.signs) { st.signs = []; const V = new S.position.constructor();
      S.traverse((o) => { const g = o.geometry, a = g && g.attributes.aLight; if (!o.isMesh || !a) return; o.updateWorldMatrix(true, false);
        const P = g.attributes.position, n = P.count, par = Array.from({ length: n }, (_, i) => i), find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
        const key = new Map(); for (let i = 0; i < n; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(3)).join(","); if (key.has(q)) par[find(i)] = find(key.get(q)); else key.set(q, i); }
        const idx = g.index; for (let i = 0; i < (idx ? idx.count : n); i += 3) { const [p, q, r] = [0, 1, 2].map((j) => (idx ? idx.getX(i + j) : i + j)); par[find(q)] = find(p); par[find(r)] = find(p); }
        const comp = new Map(); for (let i = 0; i < n; i++) { const c = find(i); if (!comp.has(c)) comp.set(c, { o, a, col: g.attributes.color, v: [], x: 0, z: 0 }); const s = comp.get(c); V.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); s.v.push([i, a.getX(i), a.getY(i), a.getZ(i), ...(g.attributes.color ? [g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)] : [])]); s.x += V.x; s.z += V.z; }
        for (const s of comp.values()) { s.x /= s.v.length; s.z /= s.v.length; if (s.x > L.box[0] && s.x < L.box[1] && s.z > L.box[2] && s.z < L.box[3]) st.signs.push(s); } });
      const ord = (s) => s.x * L.order[0] + s.z * L.order[1]; st.signs.sort((p, q) => ord(p) - ord(q)); st.signs.forEach((s, i) => { s.g = Math.floor((i * L.groups) / st.signs.length); s.on = null; const c = new T.Color(L.pool.hues[s.g % L.pool.hues.length]); s.tint = [c.r, c.g, c.b].map((v) => 1 - L.tint + L.tint * v); }); st.count = st.signs.length;
      // Each group's light on the street: a pool of its colour on the paving, on with the group (film-only).
      const cv = document.createElement("canvas"); cv.width = cv.height = 128; const cx = cv.getContext("2d"), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
      const tex = new T.CanvasTexture(cv), geo = new T.CircleGeometry(L.pool.r, 40).rotateX(-Math.PI / 2);
      st.pools = []; const every = Math.max(1, Math.ceil(st.signs.length / L.pool.max));
      st.signs.forEach((s, i) => { if (i % every) return;
        const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, color: L.pool.hues[(i / every) % L.pool.hues.length | 0], transparent: true, opacity: L.pool.gain, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        m.position.set(s.x + L.pool.front[0], L.pool.y, s.z + L.pool.front[1]); m.renderOrder = 5; m.name = "film-pool"; m.visible = false; m.frustumCulled = false; m.userData.g = s.g; S.add(m); st.pools.push(m); }); }
    const dirty = new Set();
    for (const s of st.signs) { const on = F >= L.on0 + s.g * L.step; if (on === s.on) continue; s.on = on; const m = on ? L.on : L.off;
      for (const [i, x, y, z, r, gg, b] of s.v) { s.a.setXYZ(i, x * m[0], y * m[1], z * m[2]); if (s.col) s.col.setXYZ(i, r * (on ? s.tint[0] : 1), gg * (on ? s.tint[1] : 1), b * (on ? s.tint[2] : 1)); } dirty.add(s.a); if (s.col) dirty.add(s.col); }
    for (const a of dirty) a.needsUpdate = true;
    for (const m of st.pools) m.visible = F >= L.on0 + m.userData.g * L.step;`);
export const lapsePrep = async (page) => { await page.evaluate(`(async () => { window.__T = await import("/node_modules/three/build/three.module.js"); })()`); };
