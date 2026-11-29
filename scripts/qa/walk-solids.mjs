// Walk-solid audit: does every solid the walker bumps into have something
// drawn under it, and does it hug what is drawn (player radius only)?
//
//   node scripts/qa/walk-solids.mjs [--dist=dist/client] [--worlds=home,stanford,korea]
//                                   [--out=tests/fixtures/walk-drawn.json]
//
// Runs against a QA production build (see the top of scripts/qa/smoke.mjs).
// For each solid of each village it samples a 0.2 m grid over the solid and
// a margin around it, and asks the live scene, by raycasting straight down,
// whether a walker would hit something there: a surface at body height
// (0.35–2.2 m above the ground) or a point inside a closed mesh. Overhangs
// (flags, crowns, canopies) do not count. It writes, per solid, how much of
// it is covered and how far its wall (solid + WALK_PAD) reaches past the
// drawn thing. tests/walkSolids.test.ts checks that file against the code's
// current solids, so moving or adding a solid means running this again.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { args, launch, serve, gatedContext, waitForGame, sleep } from "./lib.mjs";

const arg = args("WALK");
const worlds = String(arg("worlds", "home,stanford,korea")).split(",");
const out = String(arg("out", "tests/fixtures/walk-drawn.json"));
const server = await serve({ dir: String(arg("dist", "dist/client")), port: Number(arg("port", 0)) });
const browser = await launch();
const result = {};
try {
  for (const world of worlds) {
    const seed = { version: 1, revision: 0, coins: 0, xp: 0, position: [0, 5], world, upgrades: { boathouse: 1, garden: 1 }, color: "#6f8670", hat: true, bestRace: null, bestBasket: 0, memories: [], rewards: [] };
    const { context } = await gatedContext(browser, server.base, { viewport: { width: 800, height: 600 } }, { seed });
    const page = await context.newPage();
    await page.goto(`${server.base}/play?tier=medium`);
    await waitForGame(page);
    // Lazy art (life, landmarks) settles in after the first frames.
    await sleep(15000);
    result[world] = await page.evaluate(audit, world);
    await context.close();
    console.log(`${world}: ${result[world].length} solids`);
  }
} finally {
  await browser.close();
  server.close();
}
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
console.log(`wrote ${out}`);

/** In the page: one row per solid, in solidSourcesInWorld order. */
function audit(world) {
  const q = window.__qa;
  const T = q.water.THREE;
  const W = q.walk;
  const meshes = [];
  q.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const m = [].concat(o.material)[0];
    if (!m || m.visible === false || m.colorWrite === false || (m.transparent && m.opacity < 0.05)) return;
    // Static batches hide their originals (userData.baked) but keep them
    // raycastable; their merged meshes are not.
    for (let c = o; c; c = c.parent) {
      if (!c.visible && !c.userData.baked) return;
      if (c === q.player) return;
    }
    meshes.push(o);
  });
  for (const o of meshes) for (const m of [].concat(o.material)) m.side = T.DoubleSide;
  const rc = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  const origin = new T.Vector3();
  const normal = new T.Vector3();
  const normalMatrix = new T.Matrix3();
  const blocked = (x, z, g) => {
    origin.set(x, g + 40, z);
    rc.set(origin, down);
    let above = 0;
    let nearest = null;
    for (const hit of rc.intersectObjects(meshes, false)) {
      const y = hit.point.y - g;
      if (y > 0.35 && y < 2.2) return true;
      if (y >= 2.2) {
        above++;
        if (!nearest || hit.point.y < nearest.point.y) nearest = hit;
      }
    }
    if (!(above % 2) || !nearest?.face) return false;
    normalMatrix.getNormalMatrix(nearest.object.matrixWorld);
    normal.copy(nearest.face.normal).applyMatrix3(normalMatrix).normalize();
    return Math.abs(normal.y) > 0.3;
  };
  const r = (n) => Math.round(n * 100) / 100;
  const pad = W.WALK_PAD;
  return W.solidSourcesInWorld(world).map(({ source, solid }) => {
    const [cx, cz, hw, hd] = solid;
    const row = { source, solid: solid.map(r) };
    // Water is a drop, not a thing: nothing is drawn at body height there.
    if (source === "koreaWater") return { ...row, water: true };
    const margin = 0.8;
    const nx = Math.min(70, Math.max(6, Math.ceil(((hw + margin) * 2) / 0.2)));
    const nz = Math.min(70, Math.max(6, Math.ceil(((hd + margin) * 2) / 0.2)));
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let inside = 0, insideHit = 0, hits = 0;
    for (let a = 0; a <= nx; a++)
      for (let c = 0; c <= nz; c++) {
        const x = cx - hw - margin + (2 * (hw + margin) * a) / nx;
        const z = cz - hd - margin + (2 * (hd + margin) * c) / nz;
        const on = blocked(x, z, W.terrainHeightAt(x, z, world));
        const inSolid = Math.abs(x - cx) <= hw && Math.abs(z - cz) <= hd;
        if (inSolid) {
          inside++;
          if (on) insideHit++;
        }
        // Only drawn things that touch the solid itself count.
        if (!on || Math.abs(x - cx) > hw + 0.25 || Math.abs(z - cz) > hd + 0.25) continue;
        hits++;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
      }
    if (!hits) return { ...row, cover: 0, drawn: null, excess: r(Math.max(hw, hd) + pad) };
    const excess = Math.max(
      minX - (cx - hw - pad),
      cx + hw + pad - maxX,
      minZ - (cz - hd - pad),
      cz + hd + pad - maxZ,
    );
    return { ...row, cover: r(insideHit / Math.max(1, inside)), drawn: [r(minX), r(maxX), r(minZ), r(maxZ)], excess: r(excess) };
  });
}
