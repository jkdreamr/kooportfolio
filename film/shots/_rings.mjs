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
export const MOON = { centre: [-62.2, 27.7, -35.3], radius: 4 };
export const moonTick = new Function("t", "f", "fps", "k", `if (f !== -1 || k.state.moon) return; k.state.moon = true;
  const S = __qa.scene; let Mesh, Sphere, base;
  S.traverse((o) => {
    if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor;
    if (o.geometry && o.geometry.type === "SphereGeometry" && !Sphere) Sphere = o.geometry.constructor;
    if (!base && o.type === "Mesh" && o.material && o.material.type === "MeshStandardMaterial") base = o.material;
    const m = o.material;
    if (m && m.fragmentShader && m.fragmentShader.includes("moon * night * sunShown")) { m.fragmentShader = m.fragmentShader.replace("moon * night * sunShown", "0.0"); m.needsUpdate = true; k.state.sky = true; }
  });
  const m = base.clone(); m.map = null; m.color.set("#000000"); m.emissiveMap = null; m.emissive.setRGB(0.78, 0.86, 1.0); m.emissiveIntensity = 1;
  m.toneMapped = false; m.fog = false; m.side = 2; m.transparent = false; m.opacity = 1; m.vertexColors = false; m.depthWrite = true; m.depthTest = true; m.needsUpdate = true;
  const moon = new Mesh(new Sphere(${MOON.radius}, 64, 40), m); moon.position.set(${MOON.centre.join(", ")}); moon.frustumCulled = false; moon.name = "film-moon";
  S.add(moon); k.state.moonInfo = [!!Mesh, !!Sphere, !!base, !!k.state.sky];
`);
