// Straight-line camera tables and the film moon for the korea-night sequence. Film-only.
import { check } from "../harness/steady.mjs";
import { HANDLE } from "./_korea_night.mjs";

/** Straight line from `a` to `b`, lens held on `target`; `along(u)` maps 0..1 time to 0..1 distance. */
export function ringTable(id, a, b, target, { frames = 56, fov = 60, along = (u) => u } = {}) {
  const N = frames + HANDLE + 2;
  const table = Array.from({ length: N + 1 }, (_, f) => {
    const s = along(f / (frames - 1)); // u = 1 on the last timeline frame; the handles carry on past it
    return { pos: a.map((v, c) => v + (b[c] - v) * s), target, fov, roll: 0, near: 0.1 };
  });
  table.lint = check(table, 60, undefined, id);
  return table;
}

// The moon. The site's moon is painted by the sky shader at a fixed place on the screen (top right, whatever
// the camera does), so a flight cannot head for it. Film-only: that painted moon is switched off and a moon of
// the same colour hangs in the world beyond N Seoul Tower, on the line from J6_OUT (where the Han flight tops
// the north bank) past the east side of the tower deck (PASS).
export const J6_OUT = [-20.019, 8.639, 13.5], J6_SPEED = 21, PASS = [-31.2, 19.0, -30.6];
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
export const MOON = { centre: J6_OUT.map((v, i) => +(v + (ray[i] / rl) * (rl + 16)).toFixed(2)), radius: 4, hex: "#F4F1EA", cap: 40, gain: Number(process.env.J6_MOONGAIN ?? 2.2), pole: ray.map((v) => +(-v / rl).toFixed(5)) };

// Page-side helpers for film-only props: plain meshes built from the scene's own classes.
export const KIT = `const kit = (() => { const S = __qa.scene; let Mesh, Box, Sphere, std;
  S.traverse((o) => {
    if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor;
    if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor;
    if (o.geometry && o.geometry.type === "SphereGeometry" && !Sphere) Sphere = o.geometry.constructor;
    if (!std && o.type === "Mesh" && o.material && o.material.type === "MeshStandardMaterial") std = o.material;
  });
  const BG = Object.getPrototypeOf(Box.prototype).constructor, Attr = new Box(1, 1, 1).attributes.position.constructor;
  const geo = (pos, idx) => { const g = new BG(); g.setAttribute("position", new Attr(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const glow = (hex, gain = 1) => { const m = std.clone(); m.map = null; m.color.set("#000000"); m.emissiveMap = null; m.emissive.set(hex); m.emissiveIntensity = gain;
    m.toneMapped = false; m.fog = false; m.side = 2; m.transparent = false; m.opacity = 1; m.vertexColors = false; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.visible = true; m.needsUpdate = true; return m; };
  const add = (parent, g, m, name) => { const o = new Mesh(g, m); o.frustumCulled = false; o.name = name; parent.add(o); return o; };
  return { S, Mesh, Box, Sphere, std, glow, add }; })();
`;
export const moonSrc = `if (!k.state.moon) { k.state.moon = true; ${KIT}
  kit.S.traverse((o) => { const m = o.material;
    if (m && m.fragmentShader && m.fragmentShader.includes("moon * night * sunShown")) { m.fragmentShader = m.fragmentShader.replace("moon * night * sunShown", "0.0"); m.needsUpdate = true; } });
  { const T = window.__T, c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d");
    // Shading, film-only: maria and soft craters and a darker limb, all more than CAP degrees from the point of the
    // moon that faces the flight line, so the cap the lens sees once the disc overfills the frame is the flat colour.
    g.fillStyle = "${MOON.hex}"; g.fillRect(0, 0, 2048, 1024);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const CAP = ${MOON.cap}, y0 = (CAP / 180) * 1024;
    const limb = g.createLinearGradient(0, y0, 0, 512); limb.addColorStop(0, "rgba(120,128,150,0)"); limb.addColorStop(1, "rgba(70,80,110,0.85)");
    g.fillStyle = limb; g.fillRect(0, y0, 2048, 1024 - y0);
    for (let i = 0; i < 90; i++) { const big = i < 14, r = big ? 60 + rnd() * 90 : 8 + rnd() * 26, y = y0 + r + rnd() * (540 - y0 - r), x = rnd() * 2048, sx = 1 / Math.max(0.35, Math.sin((y / 1024) * Math.PI));
      for (const dx of [-2048, 0, 2048]) { g.save(); g.translate(x + dx, y); g.scale(sx, 1);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, r), a = big ? 0.85 : 0.8; gr.addColorStop(0, "rgba(66,74,100," + a + ")"); gr.addColorStop(big ? 0.6 : 0.75, "rgba(66,74,100," + a * 0.8 + ")"); gr.addColorStop(1, "rgba(66,74,100,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); } }
    // terminator: one side of the disc falls into shade, again only outside the cap
    for (let x = 0; x < 2048; x += 16) { const a = 0.85 * Math.max(0, Math.cos((x / 2048) * 2 * Math.PI - 0.9)), gr = g.createLinearGradient(0, y0, 0, y0 + 220);
      gr.addColorStop(0, "rgba(40,48,80,0)"); gr.addColorStop(1, "rgba(40,48,80," + a + ")"); g.fillStyle = gr; g.fillRect(x, y0, 16, 1024 - y0); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = "srgb"; tex.anisotropy = 8;
    const m = new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }); m.color.setRGB(${MOON.gain} * 0.955, ${MOON.gain}, ${MOON.gain}); // calibrated: the frame reads ${MOON.hex} after the site's tone curve
    const o = new T.Mesh(new T.SphereGeometry(${MOON.radius}, 192, 96), m); o.name = "film-moon"; o.frustumCulled = false; o.userData.noPop = true; o.position.set(${MOON.centre.join(", ")});
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(${MOON.pole.join(", ")})); kit.S.add(o); }
}
`;
/** Film-only moon, installed on the first tick. */
export const moonTick = new Function("t", "f", "fps", "k", moonSrc);
