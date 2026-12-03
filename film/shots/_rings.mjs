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
export const J6_OUT = [-20.019, 8.639, 13.5], J6_SPEED = 13.94, PASS = [-31.2, 19.0, -30.6];
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
export const MOON = { centre: J6_OUT.map((v, i) => +(v + (ray[i] / rl) * (rl + 16)).toFixed(2)), radius: 4, hex: "#F4F1EA" };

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
  { const o = kit.add(kit.S, new kit.Sphere(${MOON.radius}, 192, 96), kit.glow("${MOON.hex}"), "film-moon"); o.userData.noPop = true; o.position.set(${MOON.centre.join(", ")}); }
}
`;
/** Film-only moon, installed on the first tick. */
export const moonTick = new Function("t", "f", "fps", "k", moonSrc);
