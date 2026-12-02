// e1 (446 f, 16 beats): out of the real keyhole of the Home kitchen door to all three islands. ONE straight line and
// ONE fixed lens direction (33 deg off the door's normal, 42 deg down): the camera backs away along a fixed ray, the
// view width growing at a rate that only eases down (10x faster at the keyhole than at the end) (0.012 m to 560 m); nothing pans, tilts or rolls. For the first 10 preview
// frames the keyhole shows the lit Go room (a still of the real room, film-only); then plate, knob, door, house,
// village, Home island, Stanford (screen left) and Korea (screen right); then the colour drains and the three fold flat.
// The engine draws one island per world, so the other two are separate passes of this same camera, shifted by OFF:
//   FILM_WORLD=stanford|korea renders that island; FILM_MATTE=1 renders it again with the island hidden (sky only)
//   so _v4.py can cut it out and lay it over the Home pass. Where the islands sit relative to Home is the film's choice.
import { readFileSync } from "node:fs";
import { enter, hideAvatarNear, linted } from "./_reveal.mjs";
import { POPUP } from "../harness/popup.mjs";
const WORLD = process.env.FILM_WORLD || "home", MATTE = !!process.env.FILM_MATTE, KEY = !!process.env.FILM_KEY; // KEY: keyhole aperture drawn white, for _v5.py to cut
const N = 446, K0 = [-10.4255, 1.586, -7.7245], C = [0, -14, -16], W0 = 0.012, W1 = 560, AZ = 0.58, EL = 0.73;
const R = [Math.cos(AZ), 0, -Math.sin(AZ)], BK = [-Math.sin(AZ), 0, -Math.cos(AZ)];   // screen right, and away from the lens
const place = (r, b, c) => [C[0] + R[0] * r + BK[0] * b - c[0], 0, C[2] + R[2] * r + BK[2] * b - c[1]];
const OFF = { home: [0, 0, 0], stanford: place(-118, 50, [14, 36]), korea: place(118, 50, [7, 16]) }[WORLD];
// FILM_LATE=1 / FILM_EARLY=1 render the same frames with dusk and ink 8 and 7 preview frames later / ink 6 earlier:
// _v5.py sweeps between the states as travelling waves (dusk outward from Home, paper inward from the frame edges)
// #13 first half, all in single-frame steps on the beat grid: dusk on beat 13, the sky to paper on beat 14, then each
// island folds flat from its shore inwards, one ring per sixteenth (popup.mjs, hard edge)
const PC = { home: [-6, -18], stanford: [14, 36], korea: [7, 16] }[WORLD], RS = { home: 1, stanford: 1.5, korea: 1.5 }[WORLD], BEAT = 27.905, VAR = process.env.FILM_LATE ? "L" : process.env.FILM_EARLY ? "E" : "", F_INK0 = Math.round(14 * BEAT), F_DUSK = Math.round(13 * BEAT) + (VAR === "L" ? 16 : 0), F_INK = VAR === "L" ? F_INK0 + 14 : VAR === "E" ? F_DUSK + 16 : F_INK0, ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
const dir = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)];
const TABLE = linted("e1", Array.from({ length: N + 11 }, (_, f) => {
  const u = f / (N - 1), w = W0 * Math.pow(W1 / W0, 0.25 * u + 0.75 * (1 - Math.pow(1 - u, 3))), tg = mix(K0, C, w / W1).map((v, i) => v - OFF[i]);
  let d = w / 1.121, fov = 35;
  if (d < 0.3) { fov = (Math.atan((w / 0.6) * (9 / 16)) * 360) / Math.PI; d = 0.3; }
  return { pos: tg.map((v, i) => v + dir[i] * d), target: tg, fov, roll: 0, hour: f < F_DUSK ? 16.5 : 18.9, key: KEY, kw: Math.max(0, 1 - w / 2), pc: PC, ink: f < F_INK ? 1 : 0, rad: f < F_INK ? null : f < F_INK0 + 7 ? 400 : [70, 56, 42, 28, 14, 0][Math.min(5, Math.floor((f - F_INK0 - 7) / 7))] * RS };
}));
const IMG = "data:image/png;base64," + readFileSync(new URL("../out/stills/goroom.png", import.meta.url)).toString("base64");
const home = enter(WORLD, null, TABLE, 7);
export default {
  id: KEY ? "e1_key" : WORLD === "home" ? "e1" + VAR : "e1" + VAR + "_" + WORLD + (MATTE ? "_m" : ""), frames: N,
  setup: async (page) => {
    await home(page);
    await page.evaluate(async (d) => { const im = new Image(); im.src = d; await im.decode(); window.__goImg = im; }, IMG);
    await page.evaluate(`(async () => { ${POPUP} })()`);
  },
  pageSetup: MATTE || WORLD !== "home" ? new Function(`const MATTE_ON = ${MATTE}; return (${hideAvatarNear.toString()})().then(() => __film.hooks.push(() => { const h = __qa.scene.getObjectByName("hub-root"); if (h && MATTE_ON) h.visible = false; const fg = __qa.scene.fog; if (fg) { fg.near = 1e6; fg.far = 2e6; } }))`) : hideAvatarNear,
  frame: function (t) {
    const f = Math.round(t * 60), c = window.__table[f], K0 = [-10.4255, 1.586, -7.7245];
    if (c.rad == null) window.__popup.off(); else window.__popup.set({ centre: c.pc, radius: c.rad, soft: 1, ink: c.ink });
    if (!window.__knobFix) { const fg = __qa.scene.fog; if (fg) { fg.near = 1e6; fg.far = 2e6; } // the other islands sit in the same clear air as Home
      __film.hour(c.hour); __film.cam = { pos: c.pos, target: c.target, fov: c.fov, roll: 0 }; return; }
    if (!window.__bore) {
      const [knob, , , , hole, slot] = window.__knobFix, V = __qa.camera.position.constructor, v = new V();
      const black = hole.material.clone();
      black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);\n#include <dithering_fragment>"); };
      black.customProgramCacheKey = () => "film-flat-black";
      hole.material = black; slot.material = black;
      let map = null; __qa.scene.traverse((o) => { const m = o.material && o.material.map; if (!map && m && !m.isDataTexture && !m.isCompressedTexture && !m.isVideoTexture) map = m; });
      if (!map) throw new Error("g2: no texture to copy in the scene");
      const tex = map.clone(); tex.source = new map.source.constructor(window.__goImg); tex.repeat.set(1, 1); tex.offset.set(0, 0); tex.rotation = 0;
      tex.flipY = true; tex.colorSpace = "srgb"; tex.generateMipmaps = true; tex.matrixAutoUpdate = true; tex.updateMatrix(); tex.needsUpdate = true;
      const lit = knob.material.clone(); lit.color.set("#000000"); lit.emissive.set("#ffffff"); lit.emissiveMap = tex; lit.metalness = 0; lit.roughness = 1;
      lit.depthTest = false; lit.depthWrite = false; lit.fog = false; lit.toneMapped = false;
      const H = 0.05, W = (H * 16) / 9, cy = hole.position.y - 0.013;
      window.__bore = [hole].map((o) => {
        const m = new o.constructor(o.geometry.clone(), lit); m.position.copy(o.position); m.rotation.copy(o.rotation); m.position.z += 0.0004; m.renderOrder = 50;
        __qa.scene.add(m); m.updateMatrixWorld(true);
        const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); uv.setXY(i, 0.5 + (v.x - hole.position.x) / W, 0.5 + (v.y - cy) / H); }
        uv.needsUpdate = true; return m;
      });
      window.__boreMat = lit;
    }
    if (c.key) window.__boreMat.emissiveMap = null;
    window.__boreMat.emissiveIntensity = c.key && f < 40 ? 1 : 0; // room seen through the keyhole on preview frames 0-9, gone by 11
    for (const m of window.__bore) m.visible = window.__boreMat.emissiveIntensity > 0;
    __film.hour(c.hour);
    const h = window.__knobFix[4].position, o = [(h.x - K0[0]) * c.kw, (h.y - K0[1]) * c.kw, (h.z - K0[2]) * c.kw]; // the keyhole as built
    __film.cam = { pos: c.pos.map((v, i) => v + o[i]), target: c.target.map((v, i) => v + o[i]), fov: c.fov, roll: 0 };
  },
};
