// Pop-up book (film/POPUP.md). FILM-ONLY: nothing here touches src/. Two halves:
//   POPUP  page code (a string): eval it once in the page, it defines window.__popup.
//   aheadRadius / waveRadius  node helpers that build the per-frame radius list for a shot table.
//
// Page API (all lengths in world units, xz in world space):
//   __popup.set({ centre: [x, z], radius, soft = 4, ground = 0, ink = 1 })        one wave
//   __popup.set({ centres: [[x, z], ...up to 3], radii: [...], grounds: [...], soft, ink })   one wave per island
//       inkRadii: [...]  radius of the INKED world per centre (default = radii); keep it behind radii so things stand white first
//       paper: 0         height-only pop-up, everything keeps its real colour (street level); flat: 0.14 flat height factor
//       ink is PER OBJECT (owner: set at once): a connected piece of geometry takes colour whole, in one frame, when inkRadius reaches its centre.
//       skyInk: 0|1 the sky alone (default = ink).
//       sky: k           (needs window.__film.cam set before set() in the same frame) sky/water/underside take colour inside a screen circle of k x inkRadius around each centre
//   __popup.off()   normal world (the patch stays compiled in, it is switched off by a uniform)
//   __popup.patch() re-scan the scene (set() does it for you; call it after adding meshes by hand)
// What it does to every Mesh/InstancedMesh/SkinnedMesh material that three.js builds from its chunks (Standard,
// Physical, Lambert, Phong, Toon, Basic), after the site's own onBeforeCompile hook has run:
//   vertex   g = 1 inside the wave radius, 0 outside, soft edge of width `soft`. Height above `ground` is multiplied by
//            backOut(g) (about 8% overshoot), so things stand up out of the page with a small bounce.
//   fragment colour = mix(paper with facet shading, real colour, smoothstep(0.55, 1, g)): paper first, then ink.
//            g is recomputed per pixel here, so big ground triangles take ink along the wave edge, not all at once.
//            The paper is shaded by the lit picture's brightness, so relief and cast shadows read on the white.
//            Anything within 0.15-0.5 units of the ground (paving, kerbs) is never flattened (Stanford's fix).
//   shadows  one shared depth material with the same vertex move, so cast shadows follow.
// ShaderMaterials (sky, water, island underside, sprites) cannot be moved generically: their colour is mixed to paper
// by the single number `ink` (0 = paper, 1 = real). Meshes with userData.noPop are left alone (letters.mjs).
// PAPER is #F4F1EA. The site grades the picture in a post pass, so the linear value written by the shader is PAPER_LIN,
// found by measuring stills; re-measure if the grade changes.
export const PAPER = "#F4F1EA", PAPER_LIN = [1.12, 1.09, 1.0];
export const POPUP = `{ const T = await import("/node_modules/three/build/three.module.js"); const qa = window.__qa;
  const U = { uPopC: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] }, uPopR: { value: [0, 0, 0] }, uPopSoft: { value: 4 }, uPopOn: { value: 0 }, uPopInk: { value: 1 }, uPopRI: { value: [0, 0, 0] }, uPopPaper: { value: 1 }, uPopFlat: { value: 0.14 }, uPopS: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] }, uPopH: { value: new T.Vector3() }, uPopHC: { value: new T.Vector3() }, uPopSky: { value: 1 }, uPaper: { value: new T.Vector3(${PAPER_LIN.join(", ")}) } };
  const VP = "uniform vec3 uPopC[3]; uniform float uPopR[3]; uniform float uPopSoft; uniform float uPopOn; uniform float uPopFlat; uniform vec3 uPopH; uniform vec3 uPopHC; attribute vec3 aPopC; varying vec2 vPopO; varying float vPopG; varying vec3 vPopW;\\nfloat popBack(float t) { float u = t - 1.0; return 1.0 + 2.5 * u * u * u + 1.5 * u * u; }\\n";
  const VM = "\\nvec4 popW = vec4(transformed, 1.0);\\n#ifdef USE_BATCHING\\npopW = batchingMatrix * popW;\\n#endif\\n#ifdef USE_INSTANCING\\npopW = instanceMatrix * popW;\\n#endif\\npopW = modelMatrix * popW; vPopW = popW.xyz;\\n{ vec4 po = vec4(aPopC, 1.0);\\n#ifdef USE_BATCHING\\npo = batchingMatrix * po;\\n#endif\\n#ifdef USE_INSTANCING\\npo = instanceMatrix * po;\\n#endif\\nvPopO = (modelMatrix * po).xz; }\\n{ float g = 0.0, d0 = 1e9, gr = 0.0; for (int i = 0; i < 3; i++) { float d = distance(popW.xz, uPopC[i].xz); g = max(g, 1.0 - smoothstep(uPopR[i] - uPopSoft, uPopR[i], d)); if (d < d0) { d0 = d; gr = uPopC[i].y; } }\\n  if (distance(popW.xz, uPopH.xy) < uPopH.z) g = min(g, 1.0 - smoothstep(uPopHC.z - uPopSoft, uPopHC.z, distance(popW.xz, uPopHC.xy)));\\n  g = mix(1.0, g, uPopOn); vPopG = g; popW.y = gr + (popW.y - gr) * mix(mix(uPopFlat, 1.0, popBack(g)), 1.0, 1.0 - smoothstep(0.15, 0.5, popW.y - gr)); }\\n";
  const VPROJ = VM + "mvPosition = viewMatrix * popW; gl_Position = projectionMatrix * mvPosition;\\n";
  const VWORLD = "\\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\\nworldPosition = popW;\\n#endif\\n";
  const FP = "uniform vec3 uPaper; uniform float uPopOn; uniform float uPopPaper; uniform vec3 uPopC[3]; uniform float uPopRI[3]; uniform float uPopSoft; varying float vPopG; varying vec3 vPopW; varying vec2 vPopO;\\n";
  const FM = "{ vec3 pn = normalize(cross(dFdx(vPopW), dFdy(vPopW))); if (dot(pn, cameraPosition - vPopW) < 0.0) pn = -pn; float sh = 0.3 + 0.7 * clamp(dot(pn, normalize(vec3(0.45, 0.8, 0.4))) * 0.5 + 0.5, 0.0, 1.0); float lum = clamp(dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) * 1.1, 0.0, 1.0); sh *= 0.22 + 0.6 * lum; float pg = 0.0, pd = 1e9; for (int i = 0; i < 3; i++) { float d = distance(vPopO, uPopC[i].xz); if (d < pd) { pd = d; pg = step(d, uPopRI[i]); } } gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uPaper * 1.12 * sh, gl_FragColor.rgb, pg), uPopOn * uPopPaper); }\\n";
  const link = (s) => { for (const k in U) s.uniforms[k] = U[k]; };
  const after = (src, tag, add) => src.includes(tag) ? src.replace(tag, tag + add) : null, before = (src, tag, add) => src.includes(tag) ? src.replace(tag, add + tag) : null;
  const hook = (m) => { const old = m.onBeforeCompile, key = m.customProgramCacheKey; m.userData.popup = true;
    m.onBeforeCompile = function (s, r) { try { old && old.call(this, s, r); } catch (e) {}
      const v = after(s.vertexShader, "#include <project_vertex>", VPROJ); if (!v) return; link(s);
      s.vertexShader = (after(v, "#include <worldpos_vertex>", VWORLD) || v).replace("#include <common>", "#include <common>\\n" + VP);
      const f = before(s.fragmentShader, "#include <tonemapping_fragment>", FM) || before(s.fragmentShader, "#include <colorspace_fragment>", FM);
      s.fragmentShader = f ? f.replace("#include <common>", "#include <common>\\n" + FP) : s.fragmentShader; };
    m.customProgramCacheKey = function () { return (key ? key.call(this) : "") + "|popup"; }; m.needsUpdate = true; };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.onBeforeCompile = (s) => { link(s); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\\n" + VP).replace("#include <project_vertex>", "#include <project_vertex>" + VPROJ); }; depth.customProgramCacheKey = () => "popup-depth";
  const raw = (m, sky) => { m.userData.popup = true; if (!/gl_FragColor/.test(m.fragmentShader)) return; const i = m.fragmentShader.lastIndexOf("}"); m.fragmentShader = m.fragmentShader.slice(0, i).replace(/void\\s+main\\s*\\(/, "uniform vec3 uPaper; uniform float uPopInk; uniform float uPopSky; uniform vec3 uPopS[3];\\nvoid main(") + (sky ? "{ float pk = uPopSky;" : "{ float pk = uPopInk; for (int i = 0; i < 3; i++) pk = max(pk, step(distance(gl_FragCoord.xy, uPopS[i].xy), uPopS[i].z));") + " gl_FragColor.rgb = mix(uPaper * 0.84, gl_FragColor.rgb, pk); } }" + m.fragmentShader.slice(i + 1); m.uniforms.uPaper = U.uPaper; m.uniforms.uPopInk = U.uPopInk; m.uniforms.uPopS = U.uPopS; m.uniforms.uPopSky = U.uPopSky; m.needsUpdate = true; };
  const popup = (window.__popup = { U }), names = (o) => { let s = ""; for (let p = o; p; p = p.parent) s += p.name + "/"; return s; };
  // aPopC: per vertex, the centre (local) of the connected piece of geometry it belongs to, so a whole object inks at once.
  const pieces = (g) => { if (g.userData.popC || !g.attributes || !g.attributes.position) return; g.userData.popC = true; const P = g.attributes.position, n = P.count, par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, key = new Map();
    for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 50) + "," + Math.round(P.getY(i) * 50) + "," + Math.round(P.getZ(i) * 50), j = key.get(k); if (j === undefined) key.set(k, i); else par[find(i)] = find(j); }
    const I = g.index, m = I ? I.count : n; for (let t = 0; t + 2 < m; t += 3) { const a = find(I ? I.getX(t) : t); par[find(I ? I.getX(t + 1) : t + 1)] = a; par[find(I ? I.getX(t + 2) : t + 2)] = a; }
    const box = new Map(); for (let i = 0; i < n; i++) { const r = find(i), x = P.getX(i), y = P.getY(i), z = P.getZ(i); let b = box.get(r); if (!b) box.set(r, (b = [x, x, y, z, z])); if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (y < b[2]) b[2] = y; if (z < b[3]) b[3] = z; if (z > b[4]) b[4] = z; }
    const arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const b = box.get(find(i)); arr[i * 3] = (b[0] + b[1]) / 2; arr[i * 3 + 1] = b[2]; arr[i * 3 + 2] = (b[3] + b[4]) / 2; } g.setAttribute("aPopC", new T.BufferAttribute(arr, 3)); };
  popup.patch = () => { qa.scene.traverse((o) => { if (!o.isMesh || o.userData.noPop || !o.material) return;
    if (!o.isSkinnedMesh) pieces(o.geometry); for (const m of [].concat(o.material)) { if (!m || m.userData.popup) continue; if (m.isShaderMaterial) raw(m, o.parent === qa.scene || m.side === T.BackSide || /sky|cloud/i.test(names(o))); else hook(m); }
    if (o.castShadow && !o.customDepthMaterial && ![].concat(o.material).some((m) => m.isShaderMaterial || m.alphaTest > 0)) o.customDepthMaterial = depth; }); };
  const v3 = new T.Vector3(), sz = new T.Vector2(), cam = new T.PerspectiveCamera(50, 16 / 9, 0.1, 5000);
  popup.set = ({ centre, radius, centres, radii, inkRadii, grounds, ground = 0, soft = 4, ink = 1, paper = 1, flat = 0.14, sky = 0, skyRadii, skyInk, hole }) => { popup.patch(); const C = centres || [centre], R = radii || [radius], RI = inkRadii || R, RS = skyRadii || RI; if (hole) { U.uPopH.value.set(hole.centre[0], hole.centre[1], hole.radius); U.uPopHC.value.set(hole.from[0], hole.from[1], hole.r); } else U.uPopH.value.set(0, 0, 0); const fc = window.__film && window.__film.cam; qa.gl.getDrawingBufferSize(sz); if (fc) { cam.fov = fc.fov; cam.aspect = sz.x / sz.y; cam.position.fromArray(fc.pos); cam.up.set(0, 1, 0); cam.lookAt(fc.target[0], fc.target[1], fc.target[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); }
    for (let i = 0; i < 3; i++) { const c = C[i], gy = c ? (grounds ? grounds[i] : ground) : 0; U.uPopC.value[i].set(c ? c[0] : 1e6, gy, c ? c[1] : 1e6); U.uPopR.value[i] = c ? R[i] : 0; U.uPopRI.value[i] = c ? RI[i] : 0;
      if (c && fc && sky > 0 && RS[i] > 0) { v3.set(c[0], gy, c[1]); const d = v3.distanceTo(cam.position); v3.project(cam); U.uPopS.value[i].set((v3.x * 0.5 + 0.5) * sz.x, (v3.y * 0.5 + 0.5) * sz.y, (sky * RS[i] / d) * (sz.y / 2) / Math.tan((cam.fov * Math.PI) / 360)); } else U.uPopS.value[i].set(0, 0, 0); }
    U.uPopSoft.value = soft; U.uPopInk.value = ink; U.uPopSky.value = skyInk === undefined ? ink : skyInk; U.uPopPaper.value = paper; U.uPopFlat.value = flat; U.uPopOn.value = 1; };
  popup.off = () => { U.uPopOn.value = 0; U.uPopInk.value = 1; U.uPopSky.value = 1; for (const v of U.uPopS.value) v.set(0, 0, 0); }; popup.patch(); }`;

const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// Radius list (one value per table frame) for a camera table that travels away from `centre`: the standing world's edge
// jumps to `lead` units ahead of the camera on every beat, eased over `ease` frames, and holds until the next beat, so
// the edge is never closer than lead minus the distance travelled in one beat. beat and ease are in table frames
// (60 fps table: beat 27.9, ease 14; ease-out over 10 made walls stand in one output frame). phase = table frame of the first beat.
export function aheadRadius(table, centre, { beat = 27.905, ease = 14, lead = 12, phase = 0 } = {}) {
  const d = (f) => Math.hypot(table[Math.min(table.length - 1, Math.max(0, Math.round(f)))].pos[0] - centre[0], table[Math.min(table.length - 1, Math.max(0, Math.round(f)))].pos[2] - centre[1]) + lead;
  return table.map((_, f) => { const k = Math.floor((f - phase) / beat), f0 = phase + k * beat, a = d(f0 - beat), b = d(f0); const x = Math.min(1, Math.max(0, (f - f0) / ease)); return +(a + (b - a) * x * x * (3 - 2 * x)).toFixed(3); });
}
// Radius list for one wave that fires at table frame `from` and reaches `r1` at frame `to` (ease-out), 0 before.
export const waveRadius = (frames, from, to, r1, r0 = 0) => Array.from({ length: frames + 1 }, (_, f) => +(f < from ? r0 : r0 + (r1 - r0) * easeOut((f - from) / (to - from))).toFixed(3));
// Per-frame page code: `t` is the shot time in seconds (60 fps tables). args is a JS expression string using R (radius).
export const popFrames = (radii, args) => `{ const RR = ${JSON.stringify(radii)}; const R = RR[Math.min(RR.length - 1, Math.round(t * 60))]; window.__popup.set(${args}); }`;
// Radius list that jumps to steps[k] on beat k after `from` (table frames), smoothstep-eased over `ease` frames, and holds.
export const beatSteps = (frames, steps, { from = 0, beat = 27.905, ease = 14, r0 = 0 } = {}) => Array.from({ length: frames + 1 }, (_, f) => { if (f < from) return r0; const k = Math.min(steps.length - 1, Math.floor((f - from) / beat)), a = k ? steps[k - 1] : r0, x = Math.min(1, Math.max(0, (f - from - k * beat) / ease)); return +(a + (steps[k] - a) * x * x * (3 - 2 * x)).toFixed(3); });
