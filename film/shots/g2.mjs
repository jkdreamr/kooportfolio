// g2 (390 f, 14 beats) RING CHAIN: out through the keyhole of the Home kitchen door. Frame 0 is the keyhole's
// flat black filling the lens (g1's stone). One straight pull back, square-on to the door, the keyhole circle at the
// frame centre, the view width growing at one constant rate (0.012 m to 185 m). In the first frames the keyhole shows
// the lit Go room at the far end of its bore, shrinking in the middle of the black; then plate, knob, door, house,
// and the bearing swings one way to r5's last pose (Home island centred, about half the frame).
// Film-only: the keyhole plate (_fixes.mjs), its flat black, and the bore's far end: a keyhole-shaped cut-out of a
// still of the real Go room, set 0.9 m behind the door face and drawn over it.
import { readFileSync } from "node:fs";
import { enter, hideAvatarNear, linted } from "./_reveal.mjs";
const N = 390, K0 = [-10.4255, 1.586, -7.7245], C = [0, -14, -16], W0 = 0.0123, W1 = 185, AZ = 0.58;
const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
const TABLE = linted("g2", Array.from({ length: N + 11 }, (_, f) => {
  const w = W0 * Math.pow(W1 / W0, f / (N - 1)), n = Math.log(w / 0.02) / Math.log(1.5), nEnd = Math.log(W1 / 0.02) / Math.log(1.5);
  const sm = (a, b) => { const x = Math.max(0, Math.min(1, (n - a) / (b - a))); return x * x * (3 - 2 * x); };
  // One arc, every term monotone: the aim slides from the keyhole to the island centre in proportion to the view width
  // (no intermediate door / house aims: those made the pan and tilt reverse), the bearing swings once, the lens tilts once.
  const kw = 1 - sm(8, 12), tg = mix(K0, C, w / W1);
  const az = AZ * sm(5, 11.5), el = 0.73 * sm(5, nEnd);                     // square-on to the door until the plate and knob are in frame
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  let d = w / 1.121, fov = 35;
  if (d < 0.3) { fov = (Math.atan((w / 0.6) * (9 / 16)) * 360) / Math.PI; d = 0.3; }
  return { pos: tg.map((v, i) => v + dir[i] * d), target: tg, fov, roll: 0, hour: 7 + 11.9 * Math.min(1, f / (N - 1)), kw };
}));
const IMG = "data:image/png;base64," + readFileSync(new URL("../out/stills/goroom.png", import.meta.url)).toString("base64");
const home = enter("home", null, TABLE, 7);
export default {
  id: "g2", frames: N,
  setup: async (page) => {
    await home(page);
    await page.evaluate(async (d) => { const im = new Image(); im.src = d; await im.decode(); window.__goImg = im; }, IMG);
  },
  pageSetup: hideAvatarNear,
  frame: function (t) {
    const f = Math.round(t * 60), c = window.__table[f], K0 = [-10.4255, 1.586, -7.7245];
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
        const m = new o.constructor(o.geometry.clone(), lit); m.position.copy(o.position); m.rotation.copy(o.rotation); m.position.z -= 0.9; m.renderOrder = 50;
        __qa.scene.add(m); m.updateMatrixWorld(true);
        const p = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); uv.setXY(i, 0.5 + (v.x - hole.position.x) / W, 0.5 + (v.y - cy) / H); }
        uv.needsUpdate = true; return m;
      });
      window.__boreMat = lit;
    }
    window.__boreMat.emissiveIntensity = Math.max(0, Math.min(1, (f - 3) / 2, (24 - f) / 4)); // room seen through the keyhole on preview frames 2-11 only
    for (const m of window.__bore) m.visible = window.__boreMat.emissiveIntensity > 0;
    __film.hour(c.hour);
    const h = window.__knobFix[4].position, o = [(h.x - K0[0]) * c.kw, (h.y - K0[1]) * c.kw, (h.z - K0[2]) * c.kw]; // the keyhole as built
    __film.cam = { pos: c.pos.map((v, i) => v + o[i]), target: c.target.map((v, i) => v + o[i]), fov: c.fov, roll: 0 };
  },
};
