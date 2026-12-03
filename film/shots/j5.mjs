// j5: straight down the platform stair as the Line 5 train runs in beside it and brakes, then one right arc in
// through a door as it opens. [Giga Berlin 43-45]
import { koreaFlight } from "./_korea_night.mjs";

const WINDOW = (process.env.J5_WIN ?? "9.3,1.9,-13.6").split(",").map(Number); // past the car's low far side: the dark track wall fills the lens on the out frame
const STOP = Number(process.env.J5_STOP ?? 2.1);   // seconds into the shot at which the train stops and the doors start
const shot = koreaFlight({
  id: "j5",
  frames: 200,
  points: [[3.3, 4.75, 3.2], [3.3, 1.55, -5.2], [3.3, 1.5, -10.05], [7.0, 1.4, -12.6], WINDOW],
  flight: { fov: 70, ahead: 3, posSmooth: 0.14, dirSmooth: Number(process.env.J5_DS ?? 0.7) },
  async prep(page) {
    await page.evaluate(() => __film.go("subway"));
    await page.waitForFunction(() => window.__qa?.subway && __qa.scene.getObjectByName("subway-station"), null, { timeout: 600000 });
    await page.waitForTimeout(12000);
  },
  tick: dress(STOP),
});
shot.preroll = 1000; // a resumed render replays the whole shot
export default shot;

// Film-only (allowed by the owner for the video), added at capture time:
// - Set dressing: the station is a cut-away diorama with no ceiling, so the lens saw the void above the platform
//   and inside the car. A platform ceiling with light strips, a higher concourse ceiling with the bulkhead
//   between them, a wall behind the track, and a roof on the train (it rides with the train).
// - Timetable: the site's train eases in and crawls for its last second. Here its phase is set every frame so it
//   is still running at about 9 m/s a second before it stops at `stop` seconds, and the doors open in 0.5 s.
//   `stop` null = docked with the doors open for the whole shot.
export function dress(stop) { return new Function("t", "f", "fps", "k", `const stop = ${stop};
    const P = stop === null ? 7 : t < stop ? 5 * (1 - Math.sqrt(Math.min(1, (6 * Math.pow(stop - t, 1.5)) / 46))) : Math.min(8, 5 + (t - stop) * 1.6);
    if (f === -1) __qa.subway.goto(-6, 13);
    __qa.subway.phase(P);
    if (k.state.dressed) return; k.state.dressed = true;
    const S = __qa.scene, st = S.getObjectByName("subway-station"), tr = S.getObjectByName("subway-train-baked");
    let Mesh, Box, wall;
    S.traverse((o) => { if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor; if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor; });
    st.traverse((o) => { if (!wall && o.type === "Mesh" && o.material && o.material.color && o.material.emissive) wall = o.material; });
    const mat = (hex, glow) => { const m = wall.clone(); m.map = null; m.transparent = false; m.opacity = 1; m.depthWrite = true; m.depthTest = true; m.alphaTest = 0; m.vertexColors = false; m.visible = true; m.colorWrite = true; m.needsUpdate = true; m.color.set(hex); m.emissive.set(hex); m.emissiveIntensity = glow; m.side = 2; return m; };
    const slab = mat("#cfcac0", 0.55), dark = mat("#3a3a3c", 0.25), lamp = mat("#fff6e0", 1.6);
    const box = (parent, m, x0, x1, y0, y1, z0, z1) => { const o = new Mesh(new Box(x1 - x0, y1 - y0, z1 - z0), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.name = "film-set"; o.frustumCulled = false; parent.add(o); return o; };
    const root = st.children[0];
    tr.geometry.computeBoundingBox(); const b = tr.geometry.boundingBox;
    box(root, slab, -8.8, 8.8, 4.3, 4.5, -26.2, -4.25);          // platform ceiling, above the wall tops
    box(root, slab, -8.8, 8.8, 4.5, 6.6, -4.45, -4.25);          // bulkhead up to the concourse ceiling
    box(root, slab, -8.8, 8.8, 6.6, 6.8, -4.45, 12);             // concourse ceiling
    box(root, dark, 8.75, 8.9, -1.4, 4.3, -26.2, -4.25);         // wall behind the track
    box(root, dark, -8.8, 8.9, -1.4, 4.3, -26.4, -26.2);         // end wall
    for (const x of [-2.6, 2.6]) for (let z = -24; z < -5; z += 3.2) box(root, lamp, x - 0.12, x + 0.12, 4.26, 4.3, z, z + 2.2);
    for (let z = -24; z < -5; z += 3.2) box(root, lamp, 5.3, 5.5, 4.26, 4.3, z, z + 2.2);
    box(tr, slab, b.min.x, b.max.x, b.max.y, b.max.y + 0.08, b.min.z, b.max.z);
    for (let z = b.min.z + 1; z < b.max.z - 1; z += 2.4) box(tr, lamp, (b.min.x + b.max.x) / 2 - 0.1, (b.min.x + b.max.x) / 2 + 0.1, b.max.y - 0.03, b.max.y, z, z + 1.4);
  `); }
