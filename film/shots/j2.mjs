// j2 (223 delivered frames): Korea by day in ONE shot: east at z = 12 through SEOUL and Sungnyemun, one left arc, north-east
// across the plaza into the market and up over the stall roofs on a crest (the exit to korea-night). Transition #9: it opens
// under the jet's wing; the wing's trailing edge lifts across the frame and Korea is behind it, flat white paper against
// the sky (film/POPUP.md). SEOUL stands up in 6 m paper letters across the path, Sungnyemun stands up behind them and the
// ground under them on the next beats; the camera flies through the O-U gap and the arch, and the district floods up.
// The jet is the real ride's (the Home -> Korea journey held on its approach); film-side it is flown over the lens.
// Camera table, radii and jet poses: film/lib/korea-day-paths.mjs. Render with FILM_GL=swiftshader.
import { enter } from "../lib/korea-day.mjs";
import { j2 } from "../lib/korea-day-paths.mjs";
import { POPUP } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
export default {
  id: "j2",
  frames: 446,
  async setup(page) {
    await enter(page);
    await page.evaluate((T) => { window.__kdT = T; __qa.useTimeOfDay.getState().setMode("sunset"); __qa.runtime.x = 26.6; __qa.runtime.z = -9.8; __film.journey("korea", "plane"); }, { t: j2.table, r: j2.radii, jet: j2.jet, sp: j2.spring, crowd: j2.crowd, flock: j2.flock, probe: !!process.env.KD_PROBE, title: j2.title, centre: j2.centre });
    await page.waitForFunction(() => window.__qa.journey?.phase === "ride", null, { timeout: 600000 });
    // Run the ride through the veil and hold it on the approach until Korea has mounted and compiled.
    await page.evaluate(() => { let p = 0.3; window.__kdP = 0.6; window.__kdHold = setInterval(() => { if (__qa.journey?.phase === "ride") __qa.journey.seek = p = Math.min(window.__kdP, p + 0.01); }, 100); });
    await page.waitForFunction(() => window.__film.G().world === "korea" && window.__qa.journey?.phase === "ride", null, { timeout: 900000 });
    await page.waitForTimeout(20000);
    // Film-side: colour stays a one-frame step (hard edge) while height springs. popup.mjs ties both to one radius, so the
    // injected source gets two more uniforms: geometry beyond uPopPrev (the ring inked on the last step) is scaled by uPopK.
    const src = [["uPopInk: { value: 1 },", "uPopInk: { value: 1 }, uPopPrev: { value: 0 }, uPopK: { value: 1 },"], ["uniform float uPopOn;", "uniform float uPopOn; uniform float uPopPrev; uniform float uPopK;"],
      ["popW.y = gr + (popW.y - gr) * mix(0.14, 1.0, popBack(g)); }", "popW.y = gr + (popW.y - gr) * mix(0.14, 1.0, popBack(g)); if (uPopOn > 0.5 && g > 0.5 && d0 > uPopPrev) popW.y = gr + (popW.y - gr) * uPopK; }"]]
      .reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error("popup.mjs changed: " + a); return s.split(a).join(b); }, POPUP);
    await page.evaluate(`(async () => ${src})()`);
    await page.evaluate(`(async () => ${LETTERS})()`);
  },
  pageSetup: async function () {
    clearInterval(window.__kdHold);
    await __kd.ready();
    __kd.clock(16); await __kd.veil(0); // hour 16: korea-night opens on this shot's last frame at 16:00
    __kd.hide("player-location-arrow", "village-player");
    // The ride's jet: the group under "in-world-journey" that holds the aircraft. Its transform is taken over film-side
    // (the ride keeps writing position/rotation; the matrix is ours), and it is left out of the paper treatment.
    {
      const T = await import("/node_modules/three/build/three.module.js"), root = __qa.scene.getObjectByName("in-world-journey");
      __qa.journey.seek = 0.6; __film.run(2, 1000 / 60);
      const rp = __kd.ridePose(0.6); let jet = null, best = 1e9; for (const c of root.children) { const d = Math.hypot(c.position.x - rp.x, c.position.y - rp.y, c.position.z - rp.z); if (c.isGroup && d < best) { best = d; jet = c; } }
      if (best > 5) throw new Error("j2: jet not found, nearest group " + best.toFixed(1) + " from the ride pose; children " + root.children.map((c) => c.type + c.position.toArray().map((v) => v.toFixed(0)).join("/")).join(" "));
      // Its materials are shared with the world, so it gets its own copies (otherwise the paper wave flattens it too).
      jet.traverse((o) => { o.userData.noPop = true; o.frustumCulled = false; if (o.isMesh && o.material && !Array.isArray(o.material)) { o.material = o.material.clone(); if (o.material.color) o.material.color.multiply(new T.Color(0.95, 0.98, 1.15)); } }); // the tint matches the wing colour of j1's last frame (join brightness)
      jet.matrixAutoUpdate = false; jet.updateMatrix = () => {}; // the site calls updateMatrix() on it every frame
      const q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(1, 1, 1);
      window.__kdJet = (j) => { e.set(j.rot[0], j.rot[1], j.rot[2], "YXZ"); q.setFromEuler(e); p.set(j.pos[0], j.pos[1], j.pos[2]); jet.matrix.compose(p, q, s); jet.matrixWorldNeedsUpdate = true; };
    }
    // Film-only contact fix: the wall hiker (koreaVisitors city-wall-walker) walks through the gate tunnel on this exact
    // line and would pass through the lens, so he stands beside the path in front of the gate instead.
    {
      const a = (await import("/src/game/core/npcState.ts")).npcActors.find((a) => a.id === "city-wall-walker");
      for (const [k, v] of [["x", -43.6], ["z", 13.6], ["moving", false]]) Object.defineProperty(a, k, { get: () => v, set() {}, configurable: true });
      // Film-only placement of the site's own Korea villagers: 14 stand along both sides of the north-east line across the plaza
      // into the market, facing it (see paths: j2.crowd).
      (await import("/src/game/core/npcState.ts")).activeNpcActors("korea").filter((v) => v.id !== "city-wall-walker").slice(0, 14).forEach((v, i) => { let [x, z, h] = __kdT.crowd[i]; if (x > -6.5 && z < 10.7) z = 10.85; // the north stall row stands here: these three stand at its counter, not inside it
       
        for (const [k, val] of [["x", x], ["z", z], ["moving", false], ["heading", h]]) Object.defineProperty(v, k, { get: () => val, set() {}, configurable: true }); });
    }
    // SEOUL across the path, facing the camera (west), the O-U opening centred on the line.
    {
      const T = __kdT.title, id = "seoul", add = (z) => __letters.add({ id, text: "SEOUL", at: [T.x, 0, z], heading: -Math.PI / 2, height: 6, gap: 2.8, gapAfter: 2 });
      add(T.z);
      const h = __letters.all[id].hinges; add(T.z - (h[2].position.x + h[3].position.x) / 2);
    }
    // Film-only dressing and light (camera table untouched). Everything is real geometry in the render, so it is motion-blurred with the rest.
    window.__kdDress = async () => {
      const T = await import("/node_modules/three/build/three.module.js"), S = __qa.scene, G = new T.Group(); G.name = "film-korea-dressing";
      const m = S.getObjectByName("korea-food-market"); if (!m) throw new Error("j2: market not found");
      // Copies of the site's own market stalls (the real market is 60 m north-east): two rows on the south side facing north
      // (stalls at x -30, -19, -8 and 3, 14, 25) and one on the north side facing south (x -1, 10, 21).
      for (const [k, [ox, oz, turn]] of [[13, -0.9, 1], [46, -0.9, 1], [-22, 27.2, 0]].entries()) { const c = m.clone(); c.name = "film-market-copy" + k;
        if (turn) { c.position.set(ox - m.position.x, m.position.y, oz - m.position.z); c.rotation.y = m.rotation.y + Math.PI; } else c.position.set(m.position.x + ox, m.position.y, m.position.z + oz);
        c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); m.parent.add(c); }
      // Paving inlays that follow the road surface (sampled by ray): two strips along the whole promenade, and cross bands every 3 m
      // from x -12 on, where the lens is slow enough (under 15 m/s) that a band takes 6 frames or more to pass, so they stream instead of flashing.
      { const road = S.getObjectByName("roads-korea-baked"), rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0); if (!road) throw new Error("j2: road not found"); S.updateMatrixWorld(true);
        const yAt = (x, z) => { rc.set(new T.Vector3(x, 3, z), dn); const hs = []; T.Mesh.prototype.raycast.call(road, rc, hs); if (!hs.length) throw new Error("j2: no road under " + x + "," + z); return Math.max(...hs.map((h) => h.point.y)) + 0.012; };
        const mat = new T.MeshLambertMaterial({ color: new T.Color("#6e6355"), side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 * (__qa.gl.domElement.height / 540), /* the slope term is per pixel: scaled so the depth bias equals the 540-line render's at any size */ polygonOffsetUnits: -400 });
        const ribbon = (pts, w, ax) => { const v = [], ix = []; pts.forEach(([x, z], k) => { for (const s of [-1, 1]) { const px = x + (ax ? s * w / 2 : 0), pz = z + (ax ? 0 : s * w / 2); v.push(px, yAt(px, pz), pz); } if (k) { const a = 2 * k - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
          const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const nn = g.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, ax ? -1 : 1, 0); /* cross bands wind the other way: drawn as back faces, whose normal three flips */ const b = new T.Mesh(g, mat); b.receiveShadow = true; G.add(b); };
        for (const z of [10.75, 13.25]) ribbon(Array.from({ length: 121 }, (_, k) => [-33 + k * 0.5, z]), 0.2, 0);
        for (let x = -12; x <= 27; x += 3) ribbon(Array.from({ length: 11 }, (_, k) => [x, 10.75 + k * 0.25]), 0.45, 1); }
      // Paper lantern strings: across the street (each passes over the lens), one along the grass mound of the road tunnel, two in the gate.
      const lg = new T.SphereGeometry(0.2, 12, 8), cap = new T.CylinderGeometry(0.07, 0.07, 0.06, 8), cm = new T.MeshLambertMaterial({ color: 0x2a2622 }), cols = ["#c8402f", "#e8d9b0", "#2f6f8f", "#d9a13a", "#4b8a5a"];
      const lanterns = (window.__kdLanterns = []);
      const lantern = (x, y, z, k, at) => { const mat = new T.MeshStandardMaterial({ color: new T.Color(cols[k % 5]), roughness: 0.9, emissive: new T.Color(cols[k % 5]), emissiveIntensity: 0 });
        const b = new T.Mesh(lg, mat); b.scale.set(1, 1.25, 1); b.position.set(x, y, z); b.castShadow = true; G.add(b);
        for (const dy of [0.27, -0.27]) { const c = new T.Mesh(cap, cm); c.position.set(x, y + dy, z); G.add(c); } lanterns.push({ mat, at }); };
      const cable = (a, b) => { const d = new T.Vector3().subVectors(b, a), c = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, d.length(), 5), cm); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); G.add(c); };
      const six = 27.905 / 4, when = (x) => Math.ceil(__kdT.t.findIndex((c) => c.pos[0] >= x - 12) / six); // the sixteenth on which a string starts to light: lens 12 m short of it
      const string = (pts, s0) => pts.forEach((p, k) => { lantern(p.x, p.y - 0.33, p.z, k + s0, s0 + k); if (k) cable(pts[k - 1], p); });
      for (const x of [-30, -24, -12, -6, 0, 6, 12]) string(Array.from({ length: 7 }, (_, k) => new T.Vector3(x, 3.75 - 0.5 * Math.sin((k / 6) * Math.PI), 8.4 + k * 1.2)), when(x));
      // The grass mound and portal face of the riverside road tunnel stand 2 m from the line as blank boxes; they are not drawn (a stall row stands there).
      S.getObjectByName("han-river-life").traverse((q) => { if (!q.isInstancedMesh || q.geometry.attributes.position.count !== 24) return; const M = new T.Matrix4(), P = new T.Vector3(); let n = 0;
        for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, M); P.setFromMatrixPosition(M); if (P.x > -21 && P.x < -13 && P.z > 13.5 && P.z < 21) { q.setMatrixAt(i, M.makeScale(0, 0, 0)); n++; } } if (n) q.instanceMatrix.needsUpdate = true; });
      // Three trees stand on or beside the line just before SEOUL and their foliage passed through the lens: they are not drawn.
      // Trunks and branches are static instances; the leaf cards and understory are repacked by the site as the camera moves, so those are cleared after every repack.
      { const M = new T.Matrix4(), B = new T.Box3(), C = new T.Vector3(); S.updateMatrixWorld(true); let n = 0;
        const inZone = (x, z) => x > -62 && x < -50.5 && z > 9 && z < 20.5;
        S.traverse((q) => { if (!q.isInstancedMesh || !q.visible) return;
          if (q.name === "env-leaf-shell" || q.name === "env-understory") { const at = q.instanceMatrix, add = at.addUpdateRange.bind(at);
            const scrub = () => { const a = at.array; for (let i = 0; i < q.count; i++) { const o = i * 16; if (inZone(a[o + 12], a[o + 14])) a.fill(0, o, o + 12); } };
            at.addUpdateRange = (s, c) => { scrub(); return add(s, c); }; scrub(); at.needsUpdate = true; n++; return; }
          if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); let k = 0;
          for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, M); B.copy(q.geometry.boundingBox).applyMatrix4(M.clone().premultiply(q.matrixWorld)); B.getCenter(C);
            if (inZone(C.x, C.z) && B.max.y > 0.9 && B.max.y < 9 && B.max.x - B.min.x < 4) { q.setMatrixAt(i, M.makeScale(0, 0, 0)); k++; } }
          if (k) { q.instanceMatrix.needsUpdate = true; n += k; } });
        if (!n) throw new Error("j2: line trees not found"); window.__kdTreesHidden = n; }
      // The island's underside rock is near-white from below and read as white ground under the rim: tinted to shaded stone.
      { const o = S.getObjectByName("island-underside"); if (!o) throw new Error("j2: island underside not found"); o.traverse((q) => { if (q.isMesh && q.material.color) { q.material = q.material.clone(); q.material.color.set("#6f6a66"); } }); }
      for (const [x, z] of [[-39.6, 13.2], [-36.4, 10.8]]) { lantern(x, 2.25, z, 3, -99); const l = new T.PointLight(0xffc27a, 24, 10, 2); l.position.set(x, 2.2, z); G.add(l); } // the gate tunnel is lit warm, always on
      // Steam over three stalls: puffs rise and thin out, driven by the shot time.
      const sg = new T.SphereGeometry(0.22, 10, 8), puffs = (window.__kdSteam = []);
      for (const [x, z] of [[3, 17.7], [14, 17.7], [10, 8.6]]) for (let k = 0; k < 7; k++) { const p = new T.Mesh(sg, new T.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.3, depthWrite: false })); G.add(p); puffs.push({ p, x: x + ((k * 37) % 10) / 12 - 0.4, z, k }); }
      window.__kdSteamAt = (t) => { for (const s of puffs) { const u = (t * 0.45 + s.k / 7) % 1; s.p.position.set(s.x + 0.25 * u * Math.sin(s.k * 2.1), 1.25 + 2.3 * u, s.z + 0.2 * u * Math.cos(s.k * 1.3)); s.p.scale.setScalar(0.7 + 2.2 * u); s.p.material.opacity = 0.7 * (1 - u); } };
      window.__kdLight = (f) => { const n = Math.floor((f * 2) / six); for (const l of lanterns) l.mat.emissiveIntensity = n >= l.at ? 1.6 : 0; }; // one frame each, on the sixteenths, read from the whole frame
      G.traverse((o) => { o.userData.noPop = true; }); S.add(G);
      // Under-island sky: the site's sky is a screen gradient whose lower 45% is the pale horizon colour; here it takes the mid blue,
      // so the space under the island rim reads as sky, not ground. Above 45% of frame height nothing changes.
      let sky = null; S.traverse((o) => { if (o.material?.uniforms?.topColor && o.material.uniforms.horizonColor) sky = o; }); if (!sky) throw new Error("j2: sky not found");
      // It holds until the lens is inside the gate (stone fills the frame), then steps back to the site's own sky in one frame, so the shot ends on the site's sky.
      const u = sky.material.uniforms, site = [u.horizonColor.value, S.fog ? S.fog.color.clone() : null], blue = u.midColor.value.clone().lerp(u.horizonColor.value, 0.25);
      if (S.fog) S.fog.color.copy = function () { return this; }; // the site copies its haze colour in every frame
      window.__kdSky = (f) => { const on = f < 53; u.horizonColor.value = on ? blue : site[0]; if (S.fog) S.fog.color.set(on ? blue : site[1]); };
    };
    await __kdDress();
    const hold = () => { __qa.journey.seek = 0.6; };
    for (const k of [80, 130, 190, 250, 320, 390, 440, 0]) { __film.cam = __kdT.t[k]; __kdJet(__kdT.jet[k]); __letters.pop("seoul", 9); for (let i = 0; i < 3; i++) { hold(); __film.run(1, 1000 / 60); } } // draw the line once so nothing compiles mid-shot
    // The island is in full colour from the first frame (no paper ground): the pop-up patch stays off; only the letters are paper.
    __popup.off(); __letters.pop("seoul", -1); hold(); __film.run(2, 1000 / 60);
    // Film-only dressing: a copy of the site's own market stalls (korea-food-market) stands along the south side of the
    // promenade east of the gate, facing it (the real market is 60 m north-east); the north side keeps its real bike dock, kiosk, lamps and subway entrance.
    if (__kdT.probe) { const T = await import("/node_modules/three/build/three.module.js"); const out = ["hidden " + window.__kdTreesHidden]; __qa.scene.updateMatrixWorld(true);
      const nm = (o) => { const n = []; while (o) { n.push(o.name || o.type); o = o.parent; } return n.slice(0, 5).join("<"); }, M = new T.Matrix4(), P = new T.Vector3(), B = new T.Box3(), zone = new T.Box3(new T.Vector3(-64, 0.3, 8), new T.Vector3(-52, 9, 19));
      __qa.scene.traverse((o) => { if (!o.visible || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (o.isInstancedMesh) { let n = 0, U = new T.Box3(), big = 0; for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, M); if (M.elements[0] === 0 && M.elements[5] === 0) continue; M.premultiply(o.matrixWorld); B.copy(o.geometry.boundingBox).applyMatrix4(M); B.getCenter(P); if (zone.containsPoint(P)) { n++; U.union(B); big = Math.max(big, B.max.x - B.min.x); } }
          if (n) out.push(["I", nm(o), "verts", o.geometry.attributes.position.count, "n", n, "of", o.count, "maxw", big.toFixed(1), U.min.toArray().map((v) => v.toFixed(1)), U.max.toArray().map((v) => v.toFixed(1)), o.material?.type, o.material?.color?.getHexString?.(), o.material?.side].join(" ")); }
        else if (o.isMesh) { B.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); const s = B.getSize(P); if (B.intersectsBox(zone)) out.push(["M", nm(o), o.geometry.attributes.position.count, B.min.toArray().map((v) => v.toFixed(1)), B.max.toArray().map((v) => v.toFixed(1)), o.material?.type, o.material?.color?.getHexString?.()].join(" ")); } });
      throw new Error("PROBE\n" + out.join("\n")); }
  },
  frame: function (t, f) {
    const x = t * 60, i = Math.round(x); // t is the sub-frame time (motion blur): motion is read at fractional table index x
    __qa.journey.seek = 0.6; __popup.off();
    __letters.pop("seoul", (x - __kdT.title.from) / (27.905 / 4));
    { const j = __kd.at(__kdT.jet, x); __kdJet(i < 7 ? j : { rot: j.rot, pos: [j.pos[0], j.pos[1] - 9000, j.pos[2]] }); } // once the wing has left the top of frame the jet is gone (its tail would otherwise cross the left edge)
    { const c = __kd.at(__kdT.t, x); __qa.runtime.x = c.pos[0] + 12; __qa.runtime.z = 11; } // the hidden player rides 12 m ahead of the lens: the site's shadow map and the pigeons follow the player
    __kdSteamAt(t); __kdLight(f); __kdSky(f);
    __kd.hide("player-location-arrow", "village-player");
    __film.cam = __kd.at(__kdT.t, x);
  },
};
