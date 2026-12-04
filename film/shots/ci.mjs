// ci (50 f): the Home cinema ("The picture house"), the real room: seats, curtains, stage and screen. The site plays a
// YouTube embed on the screen (DOM, not in the render), so a film-only plane on the screen shows the Banner Rush
// frames (film/out/br_ci from _br_comp.py, one per frame, sent in by `node`), rendered in the room with the room's perspective and
// the shot's motion blur. Film-only as well: the house lights are down (room materials at 0.2x, constant for the whole shot; the film-only ceiling is removed), and a
// faint projector beam with dust runs from the back wall to the screen; three other Home
// interiors that stand in the same stage space are hidden. Camera: one straight line up the centre
// aisle from behind the back row to where the screen fills the frame, slowing onto it, the lens on the screen centre.
import fs from "node:fs";
import { enter, hideAvatar } from "./_reveal.mjs";
export const N = 50, SCREEN = { c: [0, 3.65, -10.13], w: 10.4, h: 5.85 };
const D1 = SCREEN.h / 2 / Math.tan((50 * Math.PI) / 360), A = [0, 2.2, 10.2], B = [0, SCREEN.c[1], SCREEN.c[2] + D1];
const herm = (u, m0, m1) => { const u2 = u * u, u3 = u2 * u; return (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) + (u3 - u2) * m1; };
const PRE = +(process.env.CI_PRE || 0), NP = 42; // CI_PRE=1: the 42 frames before frame 0 (id cip), for the picture on the Beat Lab's board
const V0 = B.map((b, n) => ((b - A[n]) * 1.55) / (N - 1)); // per-frame velocity on frame 0
const TABLE = PRE
  ? Array.from({ length: NP * 2 + 12 }, (_, i) => { const u = Math.min(1, i / (2 * NP)), back = ((NP / 4) * Math.pow(1 - u, 4)); // quartic ease-in, arriving on A at V0
      return { pos: A.map((a, n) => a - V0[n] * back), target: SCREEN.c, fov: 50, roll: 0 }; })
  : Array.from({ length: N * 2 + 12 }, (_, i) => { const u = Math.min(1, i / (2 * (N - 1))), k = herm(u, 1.55, 0.26);
      return { pos: A.map((a, n) => a + (B[n] - a) * k), target: SCREEN.c, fov: 50, roll: 0 }; });
const room = enter("home", "theater", TABLE);
const SRC = process.env.CI_SRC || "film/out/br_ci";
export default {
  id: PRE ? "cip" : "ci", frames: (PRE ? NP : N) * 2,
  setup: async (page) => { page.on("console", (m) => { const x = m.text(); if (x.startsWith("cidbg")) console.log(x.slice(0, 6000)); }); await room(page); },
  pageSetup: async function () {
    __film.hour(23);
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    __film.hooks.push(() => { __qa.scene.traverse((o) => { if (o.name === "village-player") o.visible = false; }); if (__film.cam) { __film.cam.near = 0.1; __film.cam.far = 4000; } });
    let Box = null, basic = null, map = null, Mesh = null, Cyl = null; const lights = [];
    __qa.scene.traverse((o) => {
      if (o.isLight) lights.push(o);
      if (!o.isMesh) return; if (!Mesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh) Mesh = o.constructor;
      if (!Box && o.geometry.type === "BoxGeometry") Box = o.geometry.constructor;
      if (!Cyl && o.geometry.type === "CylinderGeometry") Cyl = o.geometry.constructor;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!basic && m.type === "MeshBasicMaterial") basic = m;
      if (!map && m.map && m.map.isTexture) map = m.map;
    });
    if (!Box || !basic || !map || !Cyl) throw new Error("ci: " + [!!Box, !!basic, !!map, !!Cyl]);
    console.log("cidbg " + JSON.stringify({ lights: lights.map((l) => [l.type, l.name, +l.intensity.toFixed(2)]), basic: basic.type, tone: __qa.gl.toneMapping, exp: __qa.gl.toneMappingExposure, mapimg: !!map.image }));
    // house lights down: every room material at 0.2x (constant for the whole shot); the film-only ceiling, which
    // sits below the top of the screen, is raised 1.7 m to clear it
    console.log("cidbg shell " + JSON.stringify((window.__shell || []).map((m) => Array.from(m.matrix.elements).map((v) => +v.toFixed(1)))).slice(0, 700));
    if (window.__shell && window.__shell[3]) { window.__shell[3].matrix.elements[13] += 1.7; window.__shell[3].material.emissiveIntensity = 0; }
    // other Home interiors stand in the same stage space and show through the cutaway walls: out of this shot
    __qa.scene.traverse((o) => { if (/^(House|HomeBuildingArt|KitchenShell)-baked$/.test(o.name)) o.visible = false; });
    const seen = new Set(); __qa.scene.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m || seen.has(m)) continue; seen.add(m); if (m.color) m.color.multiplyScalar(0.2); if (m.emissive) m.emissiveIntensity *= 0.25; if (m.uniforms) for (const k of Object.keys(m.uniforms)) { const v = m.uniforms[k].value; if (v && v.isColor) v.multiplyScalar(0.2); } } });
    for (const m of window.__shell || []) m.material.color.multiplyScalar(0.3); // the film-only walls are plain colour, not baked dark like the room: down further
    const cv = document.createElement("canvas"); cv.width = 960; cv.height = 540; const cx = cv.getContext("2d"); cx.fillStyle = "#111"; cx.fillRect(0, 0, 960, 540);
    const tex = map.clone(); tex.image = cv; tex.repeat.set(1, 1); tex.offset.set(0, 0); tex.rotation = 0; tex.flipY = true; tex.wrapS = tex.wrapT = 1001; tex.generateMipmaps = true; tex.minFilter = 1008; tex.magFilter = 1006; tex.anisotropy = 8; tex.needsUpdate = true;
    const mat = basic.clone(); mat.map = tex; mat.color.set("#ffffff"); mat.transparent = false; mat.opacity = 1; mat.toneMapped = false; mat.fog = false; mat.side = 0; mat.depthTest = true; mat.depthWrite = true; mat.blending = 1; mat.alphaTest = 0; mat.visible = true; mat.colorWrite = true; mat.clippingPlanes = null; mat.needsUpdate = true;
    console.log("cidbg mat " + JSON.stringify({ vis: basic.visible, cw: basic.colorWrite, op: basic.opacity, mesh: Mesh.name }));
    const scr = new Mesh(new Box(10.4, 5.85, 0.02), mat); scr.position.set(0, 3.65, -10.12); scr.name = "film-screen"; scr.frustumCulled = false; scr.renderOrder = 5; __qa.scene.add(scr);
    window.__scr = { cv, cx, tex };
    // the canvas takes the frames' own size (960x540, or 3840x2160 for the 4K master)
    window.__setScreen = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => { if (cv.width !== im.naturalWidth) { cv.width = im.naturalWidth; cv.height = im.naturalHeight; tex.dispose(); } cx.drawImage(im, 0, 0, cv.width, cv.height); tex.needsUpdate = true; res(1); }; im.onerror = rej; im.src = url; });
    // projector beam: a four-sided cone from the booth to the screen's corners, and dust in it
    const add = basic.clone(); add.map = null; add.color.set("#fff1d0"); add.transparent = true; add.opacity = 0.045; add.blending = 2; add.depthWrite = false; add.side = 2; add.toneMapped = false; add.fog = false; add.visible = true; add.colorWrite = true; add.depthTest = true; add.needsUpdate = true;
    const P = [0, 6.3, 10.5], S = [0, 3.65, -10.12], V = __qa.camera.position.constructor, dir = new V(S[0] - P[0], S[1] - P[1], S[2] - P[2]), len = dir.length(); dir.normalize();
    const beam = new Mesh(new Cyl(0.03, 1, 1, 4, 1, true, Math.PI / 4), add); beam.scale.set(5.2 / 0.7071, len, 2.925 / 0.7071);
    beam.position.set((P[0] + S[0]) / 2, (P[1] + S[1]) / 2, (P[2] + S[2]) / 2); beam.quaternion.setFromUnitVectors(new V(0, -1, 0), dir); beam.name = "film-beam"; beam.renderOrder = 10; __qa.scene.add(beam);
    const dustM = add.clone(); dustM.opacity = 0.5; const cube = new Box(0.02, 0.02, 0.02), dust = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) { const k = 0.15 + 0.8 * rnd(), m = new Mesh(cube, dustM); m.userData = { k, x: (rnd() - 0.5) * 2, y: (rnd() - 0.5) * 2, ph: rnd() * 6.28, sp: 0.3 + rnd() }; m.renderOrder = 11; __qa.scene.add(m); dust.push(m); }
    window.__dust = (t) => { for (const m of dust) { const d = m.userData, k = d.k; m.position.set(P[0] + (S[0] - P[0]) * k + d.x * 5.0 * k + 0.08 * Math.sin(d.ph + t * d.sp), P[1] + (S[1] - P[1]) * k + d.y * 2.8 * k + 0.1 * Math.sin(d.ph * 2 + t * d.sp * 0.7) - 0.03 * t, P[2] + (S[2] - P[2]) * k); } };
    if (window.__cam0) __film.cam = window.__cam0;
    __film.run(40);
  },
  node: async (page, f) => {
    const file = `${SRC}/s${String(PRE ? 0 : Math.min(f, N - 1)).padStart(3, "0")}.png`;
    await page.evaluate((u) => window.__setScreen(u), "data:image/png;base64," + fs.readFileSync(file).toString("base64"));
  },
  frame: function (t) {
    const T = window.__table, X = Math.max(0, Math.min(T.length - 1.001, t * 60)), i = Math.floor(X), u = X - i, a = T[i], b = T[i + 1];
    __film.cam = { pos: a.pos.map((v, n) => v + (b.pos[n] - v) * u), target: a.target, fov: 50, roll: 0 };
    window.__dust(t);
  },
};
