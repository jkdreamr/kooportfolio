// j5: straight down the platform stair as the Line 5 train pulls in beside it, then one right arc
// in through a door as it opens. [Giga Berlin 43-45]
import { koreaFlight } from "./_korea_night.mjs";

const PHASE0 = Number(process.env.J5_PHASE ?? 2.6); // train's phase at frame 0: it stops and the doors start at 5.0, open at 5.8
export default koreaFlight({
  id: "j5",
  frames: 223,
  points: [[3.3, 4.75, 3.2], [3.3, 1.55, -5.2], [3.3, 1.5, -10.05], [7.0, 1.4, -12.6]],
  flight: { fov: 70, ahead: 3, posSmooth: 0.14, dirSmooth: 0.62 },
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  // Film-only set dressing (allowed by the owner for the video): the station is a cut-away diorama with no
  // ceiling, so the lens saw the void above the platform and inside the car. Added at capture time: a platform
  // ceiling with light strips, a higher concourse ceiling with the bulkhead between them, a wall behind the
  // track, and a roof on the train (it rides with the train).
  tick: dress(PHASE0),
});

// Shared with ring_tunnel: sets the timetable phase and adds the set dressing, once, before the warm-up frames.
export function dress(phase) { return new Function("t", "f", "fps", "k", `if (f !== -1) return;
    __qa.subway.goto(-6, 13); __qa.subway.phase(${phase});
    if (k.state.dressed) return; k.state.dressed = true;
    const S = __qa.scene, st = S.getObjectByName("subway-station"), tr = S.getObjectByName("subway-train-baked");
    let Mesh, Box, wall;
    S.traverse((o) => { if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor; if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor; });
    st.traverse((o) => { if (!wall && o.type === "Mesh" && o.material && o.material.color && o.material.emissive) wall = o.material; });
    const mat = (hex, glow) => { const m = wall.clone(); m.map = null; m.transparent = false; m.opacity = 1; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.vertexColors = false; m.visible = true; m.colorWrite = true; m.needsUpdate = true; m.color.set(hex); m.emissive.set(hex); m.emissiveIntensity = glow; m.side = 2; return m; };
    const slab = mat("#cfcac0", 0.55), dark = mat("#3a3a3c", 0.25), lamp = mat("#fff6e0", 1.6);
    const box = (parent, m, x0, x1, y0, y1, z0, z1) => { const o = new Mesh(new Box(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.name = "film-set"; o.frustumCulled = false; parent.add(o); return o; };
    const root = st.children[0];
    box(root, slab, -8.8, 8.8, 4.3, 4.5, -26.2, -4.25);          // platform ceiling, above the wall tops
    box(root, slab, -8.8, 8.8, 4.5, 6.6, -4.45, -4.25);          // bulkhead up to the concourse ceiling
    box(root, slab, -8.8, 8.8, 6.6, 6.8, -4.45, 12);             // concourse ceiling
    box(root, dark, 8.75, 8.9, -1.4, 4.3, -26.2, -4.25);         // wall behind the track
    box(root, dark, -8.8, 8.9, -1.4, 4.3, -26.4, -26.2);         // end wall
    for (const x of [-2.6, 2.6]) for (let z = -24; z < -5; z += 3.2) box(root, lamp, x - 0.12, x + 0.12, 4.26, 4.3, z, z + 2.2);
    for (let z = -24; z < -5; z += 3.2) box(root, lamp, 5.3, 5.5, 4.26, 4.3, z, z + 2.2);
    tr.geometry.computeBoundingBox(); const b = tr.geometry.boundingBox;
    box(tr, slab, b.min.x, b.max.x, b.max.y, b.max.y + 0.08, b.min.z, b.max.z);
    for (let z = b.min.z + 1; z < b.max.z - 1; z += 2.4) box(tr, lamp, (b.min.x + b.max.x) / 2 - 0.1, (b.min.x + b.max.x) / 2 + 0.1, b.max.y - 0.03, b.max.y, z, z + 1.4);
  `); }
