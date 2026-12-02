// Ring joins for the korea-night sequence (TREATMENT.md, "Ring chain"): a straight line aimed at a ring's
// centre, the ring centre held at the frame centre, 2 beats (56 frames) each. Film-only.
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
// the camera does), so it cannot be flown at. Film-only: that painted moon is switched off and a moon of the
// same colour hangs in the world beyond N Seoul Tower.
// It sits on the line that continues j6's last lens axis: from j6's out position past the east side of the deck.
// J6_OUT is j6's camera position on its out frame (table[223]); j6 holds its lens on PASS, so the moon is at
// the frame centre on the cut and ring_moon carries straight on.
export const J6_OUT = [-20.019, 8.639, 13.5], J6_SPEED = 13.94, PASS = [-31.2, 19.0, -30.6];
const ray = PASS.map((v, i) => v - J6_OUT[i]), rl = Math.hypot(...ray);
export const MOON = { centre: J6_OUT.map((v, i) => +(v + (ray[i] / rl) * (rl + 16)).toFixed(2)), radius: 4, hex: "#F4F1EA" };
export const LANTERN = { centre: [-6, 1.16, -8.75], radius: 0.45, hex: "#FF7A1A" };
// The hoop on N Seoul Tower's deck that the moon flight passes through (film-only): its centre is PASS and its
// axis is the flight line, so from j6 it rings the moon and the camera goes through its middle.
export const HOOP = { centre: PASS, radius: 3.2, tube: 0.16, deck: [-35, 17.52, -30.6], hex: "#ffd9a0" };

// Page-side helpers for film-only props: plain meshes built from the scene's own classes.
//   kit.torus(R, r): a ring in the XY plane (axis z).  kit.plate(x0, x1, y0, y1, cx, cy, r): a wall with a round hole.
export const KIT = `const kit = (() => { const S = __qa.scene; let Mesh, Box, Sphere, std;
  S.traverse((o) => {
    if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor;
    if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor;
    if (o.geometry && o.geometry.type === "SphereGeometry" && !Sphere) Sphere = o.geometry.constructor;
    if (!std && o.type === "Mesh" && o.material && o.material.type === "MeshStandardMaterial") std = o.material;
  });
  const BG = Object.getPrototypeOf(Box.prototype).constructor, Attr = new Box(1, 1, 1).attributes.position.constructor;
  const geo = (pos, idx) => { const g = new BG(); g.setAttribute("position", new Attr(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const torus = (R, r, n = 96, m = 14) => { const pos = [], idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n) * Math.PI * 2, v = (j / m) * Math.PI * 2; pos.push((R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return geo(pos, idx); };
  const plate = (x0, x1, y0, y1, cx, cy, r, n = 96) => { const pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const u = (i / n) * Math.PI * 2, c = Math.cos(u), s = Math.sin(u);
      const q = Math.min(c > 1e-9 ? (x1 - cx) / c : c < -1e-9 ? (x0 - cx) / c : 1e9, s > 1e-9 ? (y1 - cy) / s : s < -1e-9 ? (y0 - cy) / s : 1e9);
      pos.push(cx + r * c, cy + r * s, 0, cx + q * c, cy + q * s, 0); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return geo(pos, idx); };
  const glow = (hex, gain = 1) => { const m = std.clone(); m.map = null; m.color.set("#000000"); m.emissiveMap = null; m.emissive.set(hex); m.emissiveIntensity = gain;
    m.toneMapped = false; m.fog = false; m.side = 2; m.transparent = false; m.opacity = 1; m.vertexColors = false; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.visible = true; m.needsUpdate = true; return m; };
  const add = (parent, g, m, name) => { const o = new Mesh(g, m); o.frustumCulled = false; o.name = name; parent.add(o); return o; };
  return { S, Mesh, Box, Sphere, std, torus, plate, glow, add }; })();
`;
const moonSrc = `if (!k.state.moon) { k.state.moon = true; ${KIT}
  kit.S.traverse((o) => { const m = o.material;
    if (m && m.fragmentShader && m.fragmentShader.includes("moon * night * sunShown")) { m.fragmentShader = m.fragmentShader.replace("moon * night * sunShown", "0.0"); m.needsUpdate = true; } });
  kit.add(kit.S, new kit.Sphere(${MOON.radius}, 64, 40), kit.glow("${MOON.hex}"), "film-moon").position.set(${MOON.centre.join(", ")});
  const hoop = kit.add(kit.S, kit.torus(${HOOP.radius}, ${HOOP.tube}), kit.glow("${HOOP.hex}"), "film-hoop");
  hoop.position.set(${HOOP.centre.join(", ")}); hoop.lookAt(${MOON.centre.join(", ")}); hoop.updateMatrixWorld(true);
  const steel = kit.glow("#20242c"), D = [${HOOP.deck.join(", ")}];
  for (const a of [-2.2, -2.75]) { const w = hoop.localToWorld(new kit.S.position.constructor(Math.cos(a) * ${HOOP.radius}, Math.sin(a) * ${HOOP.radius}, 0));
    const s = kit.add(kit.S, new kit.Box(0.12, 0.12, Math.hypot(w.x - D[0], w.y - D[1], w.z - D[2])), steel, "film-hoop-strut");
    s.position.set((w.x + D[0]) / 2, (w.y + D[1]) / 2, (w.z + D[2]) / 2); s.lookAt(w); }
}
`;
/** Film-only moon and tower hoop, installed on the first tick. */
export const moonTick = new Function("t", "f", "fps", "k", moonSrc);

// The paper lantern the sequence pulls out of (the IN join colour): a glowing globe on the plaza run's line,
// flat #FF7A1A from inside.
export const lanternSrc = `if (!k.state.lantern) { k.state.lantern = true; ${KIT}
  const g = kit.add(kit.S, new kit.Sphere(${LANTERN.radius}, 48, 32), kit.glow("${LANTERN.hex}"), "film-lantern"); g.position.set(${LANTERN.centre.join(", ")});
  const cap = kit.glow("#1a1410"); for (const y of [1, -1]) kit.add(g, new kit.Box(0.3, 0.06, 0.3), cap, "film-lantern-cap").position.set(0, y * ${LANTERN.radius}, 0);
  kit.add(g, new kit.Box(0.02, 3, 0.02), cap, "film-lantern-cord").position.set(0, ${LANTERN.radius} + 1.5, 0);
}
`;
