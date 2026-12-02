// Pop-up book (film/POPUP.md). FILM-ONLY: nothing here touches src/. Two halves:
//   POPUP  page code (a string): eval it once in the page, it defines window.__popup.
//   aheadRadius / waveRadius  node helpers that build the per-frame radius list for a shot table.
//
// Page API (all lengths in world units, xz in world space):
//   __popup.set({ centre: [x, z], radius, soft = 4, ground = 0, ink = 1 })        one wave
//   __popup.set({ centres: [[x, z], ...up to 3], radii: [...], grounds: [...], soft, ink })   one wave per island
//   __popup.off()   normal world (the patch stays compiled in, it is switched off by a uniform)
//   __popup.patch() re-scan the scene (set() does it for you; call it after adding meshes by hand)
// What it does to every Mesh/InstancedMesh/SkinnedMesh material that three.js builds from its chunks (Standard,
// Physical, Lambert, Phong, Toon, Basic), after the site's own onBeforeCompile hook has run:
//   vertex   g = 1 inside the wave radius, 0 outside, soft edge of width `soft`. Height above `ground` is multiplied by
//            backOut(g) (about 8% overshoot), so things stand up out of the page with a small bounce.
//   fragment colour = mix(paper with facet shading, real colour, smoothstep(0.55, 1, g)): paper first, then ink.
//            g is recomputed per pixel here, so big ground triangles take ink along the wave edge, not all at once.
//   shadows  one shared depth material with the same vertex move, so cast shadows follow.
// ShaderMaterials (sky, water, island underside, sprites) cannot be moved generically: their colour is mixed to paper
// by the single number `ink` (0 = paper, 1 = real). Meshes with userData.noPop are left alone (letters.mjs).
// PAPER is #F4F1EA. The site grades the picture in a post pass, so the linear value written by the shader is PAPER_LIN,
// found by measuring stills; re-measure if the grade changes.
export const PAPER = "#F4F1EA", PAPER_LIN = [1.12, 1.09, 1.0];
export const POPUP = `{ const T = await import("/node_modules/three/build/three.module.js"); const qa = window.__qa;
  const U = { uPopC: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] }, uPopR: { value: [0, 0, 0] }, uPopSoft: { value: 4 }, uPopOn: { value: 0 }, uPopInk: { value: 1 }, uPaper: { value: new T.Vector3(${PAPER_LIN.join(", ")}) } };
  const VP = "uniform vec3 uPopC[3]; uniform float uPopR[3]; uniform float uPopSoft; uniform float uPopOn; varying float vPopG; varying vec3 vPopW;\\nfloat popBack(float t) { float u = t - 1.0; return 1.0 + 2.5 * u * u * u + 1.5 * u * u; }\\n";
  const VM = "\\nvec4 popW = vec4(transformed, 1.0);\\n#ifdef USE_BATCHING\\npopW = batchingMatrix * popW;\\n#endif\\n#ifdef USE_INSTANCING\\npopW = instanceMatrix * popW;\\n#endif\\npopW = modelMatrix * popW; vPopW = popW.xyz;\\n{ float g = 0.0, d0 = 1e9, gr = 0.0; for (int i = 0; i < 3; i++) { float d = distance(popW.xz, uPopC[i].xz); g = max(g, 1.0 - smoothstep(uPopR[i] - uPopSoft, uPopR[i], d)); if (d < d0) { d0 = d; gr = uPopC[i].y; } }\\n  g = mix(1.0, g, uPopOn); vPopG = g; popW.y = gr + (popW.y - gr) * mix(0.14, 1.0, popBack(g)); }\\n";
  const VPROJ = VM + "mvPosition = viewMatrix * popW; gl_Position = projectionMatrix * mvPosition;\\n";
  const VWORLD = "\\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\\nworldPosition = popW;\\n#endif\\n";
  const FP = "uniform vec3 uPaper; uniform float uPopOn; uniform vec3 uPopC[3]; uniform float uPopR[3]; uniform float uPopSoft; varying float vPopG; varying vec3 vPopW;\\n";
  const FM = "{ vec3 pn = normalize(cross(dFdx(vPopW), dFdy(vPopW))); if (dot(pn, cameraPosition - vPopW) < 0.0) pn = -pn; float sh = 0.5 + 0.5 * clamp(dot(pn, normalize(vec3(0.45, 0.8, 0.4))) * 0.5 + 0.5, 0.0, 1.0); float pg = 0.0; for (int i = 0; i < 3; i++) pg = max(pg, 1.0 - smoothstep(uPopR[i] - uPopSoft, uPopR[i], distance(vPopW.xz, uPopC[i].xz))); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uPaper * 1.12 * sh, gl_FragColor.rgb, smoothstep(0.55, 1.0, pg)), uPopOn); }\\n";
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
  const raw = (m) => { m.userData.popup = true; if (!/gl_FragColor/.test(m.fragmentShader)) return; const i = m.fragmentShader.lastIndexOf("}"); m.fragmentShader = m.fragmentShader.slice(0, i).replace(/void\\s+main\\s*\\(/, "uniform vec3 uPaper; uniform float uPopInk;\\nvoid main(") + "gl_FragColor.rgb = mix(uPaper * 0.9, gl_FragColor.rgb, uPopInk); }" + m.fragmentShader.slice(i + 1); m.uniforms.uPaper = U.uPaper; m.uniforms.uPopInk = U.uPopInk; m.needsUpdate = true; };
  const popup = (window.__popup = { U });
  popup.patch = () => { qa.scene.traverse((o) => { if (!o.isMesh || o.userData.noPop || !o.material) return;
    for (const m of [].concat(o.material)) { if (!m || m.userData.popup) continue; if (m.isShaderMaterial) raw(m); else hook(m); }
    if (o.castShadow && !o.customDepthMaterial && ![].concat(o.material).some((m) => m.isShaderMaterial || m.alphaTest > 0)) o.customDepthMaterial = depth; }); };
  popup.set = ({ centre, radius, centres, radii, grounds, ground = 0, soft = 4, ink = 1 }) => { popup.patch(); const C = centres || [centre], R = radii || [radius];
    for (let i = 0; i < 3; i++) { const c = C[i]; U.uPopC.value[i].set(c ? c[0] : 1e6, c ? (grounds ? grounds[i] : ground) : 0, c ? c[1] : 1e6); U.uPopR.value[i] = c ? R[i] : 0; }
    U.uPopSoft.value = soft; U.uPopInk.value = ink; U.uPopOn.value = 1; };
  popup.off = () => { U.uPopOn.value = 0; U.uPopInk.value = 1; }; popup.patch(); }`;

const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// Radius list (one value per table frame) for a camera table that travels away from `centre`: the standing world's edge
// jumps to `lead` units ahead of the camera on every beat, eased over `ease` frames, and holds until the next beat, so
// the edge is never closer than lead minus the distance travelled in one beat. beat and ease are in table frames
// (60 fps table: beat 27.9, ease 10). phase = table frame of the first beat.
export function aheadRadius(table, centre, { beat = 27.905, ease = 10, lead = 12, phase = 0 } = {}) {
  const d = (f) => Math.hypot(table[Math.min(table.length - 1, Math.max(0, Math.round(f)))].pos[0] - centre[0], table[Math.min(table.length - 1, Math.max(0, Math.round(f)))].pos[2] - centre[1]) + lead;
  return table.map((_, f) => { const k = Math.floor((f - phase) / beat), f0 = phase + k * beat, a = d(f0 - beat), b = d(f0); return +(a + (b - a) * easeOut((f - f0) / ease)).toFixed(3); });
}
// Radius list for one wave that fires at table frame `from` and reaches `r1` at frame `to` (ease-out), 0 before.
export const waveRadius = (frames, from, to, r1, r0 = 0) => Array.from({ length: frames + 1 }, (_, f) => +(f < from ? r0 : r0 + (r1 - r0) * easeOut((f - from) / (to - from))).toFixed(3));
// Per-frame page code: `t` is the shot time in seconds (60 fps tables). args is a JS expression string using R (radius).
export const popFrames = (radii, args) => `{ const RR = ${JSON.stringify(radii)}; const R = RR[Math.min(RR.length - 1, Math.round(t * 60))]; window.__popup.set(${args}); }`;
