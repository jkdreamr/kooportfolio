// Walk-solid audit: does every solid the walker bumps into have something
// drawn under it, and does it hug what is drawn (player radius only)? And
// the opposite: is anything drawn at body height where the walker can stand
// (a barrel, a stoop, a door slab with no solid)?
//
//   node scripts/qa/walk-solids.mjs [--dist=dist/client] [--worlds=home,stanford,korea]
//                                   [--out=tests/fixtures/walk-drawn.json]
//                                   [--open=tests/fixtures/walk-open.json]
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
//
// The open pass samples every standable point of the village on a 0.25 m
// grid (the walker's own floor height: lawn, steps, the hill) with the same
// body-height test, plus "inside a closed mesh" (the first surface straight
// up faces up). Hits are grouped into touching clusters and written with
// what was hit (its ancestors' names, geometry, colour and size), skipping
// what moves (villagers, animals). The test requires every cluster to be
// fixed or listed there with a reason (small planting, overhead eaves).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { args, launch, serve, gatedContext, waitForGame, sleep } from "./lib.mjs";

const arg = args("WALK");
const worlds = String(arg("worlds", "home,stanford,korea")).split(",");
const out = String(arg("out", "tests/fixtures/walk-drawn.json"));
const openOut = String(arg("open", "tests/fixtures/walk-open.json"));
const server = await serve({ dir: String(arg("dist", "dist/client")), port: Number(arg("port", 0)) });
const browser = await launch();
const result = {};
const open = {};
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
    open[world] = await page.evaluate(openAudit, world);
    await context.close();
    console.log(`${world}: ${result[world].length} solids, ${open[world].length} open clusters`);
  }
} finally {
  await browser.close();
  server.close();
}
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
writeFileSync(openOut, JSON.stringify(open, null, 1) + "\n");
console.log(`wrote ${out}, ${openOut}`);

/** In the page: drawn things at body height where the walker can stand. */
function openAudit(world) {
  const q = window.__qa;
  const T = q.water.THREE;
  const W = q.walk;
  const MOVERS = ["village-npcs", "wildlife-menagerie", "village-player"];
  const meshes = [];
  q.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const m = [].concat(o.material)[0];
    if (!m || m.visible === false || m.colorWrite === false || (m.transparent && m.opacity < 0.05)) return;
    for (let c = o; c; c = c.parent) {
      if (!c.visible && !c.userData.baked) return;
      if (c === q.player || MOVERS.includes(c.name)) return;
    }
    meshes.push(o);
  });
  for (const o of meshes) for (const m of [].concat(o.material)) m.side = T.DoubleSide;
  // Bin meshes by their world box (4 m cells) so each ray tests a few.
  const CELL = 4;
  const bins = new Map();
  const box = new T.Box3();
  const binKey = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
  for (const o of meshes) {
    o.updateWorldMatrix(true, false);
    if (o.isInstancedMesh) {
      o.computeBoundingBox();
      box.copy(o.boundingBox);
    } else {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox);
    }
    box.applyMatrix4(o.matrixWorld);
    if (box.isEmpty()) continue;
    const x0 = Math.max(-84, box.min.x), x1 = Math.min(84, box.max.x);
    const z0 = Math.max(-56, box.min.z), z1 = Math.min(101, box.max.z);
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++)
      for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
        const k = x * 1000 + z;
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(o);
      }
  }
  const rc = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  const up = new T.Vector3(0, 1, 0);
  const origin = new T.Vector3();
  const m4 = new T.Matrix4();
  const size = new T.Vector3();
  const r = (n) => Math.round(n * 100) / 100;
  /** World box of what a ray hit (one instance of an instanced mesh). */
  const boxOf = (hit) => {
    const o = hit.object;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    m4.copy(o.matrixWorld);
    if (o.isInstancedMesh && hit.instanceId !== undefined) {
      const im = new T.Matrix4();
      o.getMatrixAt(hit.instanceId, im);
      m4.multiply(im);
    }
    return box.copy(o.geometry.boundingBox).applyMatrix4(m4);
  };
  const describe = (hit) => {
    const o = hit.object;
    const names = [];
    for (let c = o; c && names.length < 2; c = c.parent) if (c.name && c.name !== "hub-root") names.push(c.name);
    const mat = [].concat(o.material)[0];
    boxOf(hit).getSize(size);
    const color = mat.color && !(o.isInstancedMesh && o.instanceColor) ? "#" + mat.color.getHexString() : "";
    return `${names.join("<") || "-"} ${o.geometry.type.replace("Geometry", "")}${color ? " " + color : ""} ${r(size.x)}x${r(size.y)}x${r(size.z)}`;
  };
  const hitAt = (x, z, g) => {
    const list = bins.get(binKey(x, z));
    if (!list) return null;
    origin.set(x, g + 40, z);
    rc.set(origin, down);
    for (const hit of rc.intersectObjects(list, false)) {
      const y = hit.point.y - g;
      if (y > 0.35 && y < 2.2) return { y, what: describe(hit) };
    }
    // Inside a closed mesh: the first surface straight up faces up, and the
    // thing it belongs to spans the walker's body (not a roof's underside).
    origin.set(x, g + 1, z);
    rc.set(origin, up);
    const [first] = rc.intersectObjects(list, false);
    if (!first?.face) return null;
    const n = first.normal ?? first.face.normal.clone().transformDirection(first.object.matrixWorld);
    if (n.y <= 0.3 || !boxOf(first).containsPoint(origin.set(x, g + 1, z))) return null;
    return { y: first.point.y - g, what: describe(first) + " (inside)" };
  };
  const STEP = 0.25;
  const cells = [];
  for (let x = -83; x <= 83; x += STEP)
    for (let z = -55; z <= 100; z += STEP) {
      if (!W.canStand(x, z, world)) continue;
      const hit = hitAt(x, z, W.terrainHeightAt(x, z, world) + W.walkHeightAt(x, z, world));
      if (hit) cells.push({ i: Math.round(x / STEP), j: Math.round(z / STEP), ...hit });
    }
  const at = new Map(cells.map((c, n) => [c.i * 10000 + c.j, n]));
  const seen = new Uint8Array(cells.length);
  const clusters = [];
  for (let n = 0; n < cells.length; n++) {
    if (seen[n]) continue;
    seen[n] = 1;
    const stack = [n], members = [];
    while (stack.length) {
      const c = cells[stack.pop()];
      members.push(c);
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          const k = at.get((c.i + di) * 10000 + c.j + dj);
          if (k !== undefined && !seen[k]) {
            seen[k] = 1;
            stack.push(k);
          }
        }
    }
    const count = {};
    for (const c of members) count[c.what] = (count[c.what] ?? 0) + 1;
    const is = members.map((c) => c.i), js = members.map((c) => c.j);
    clusters.push({
      cells: members.length,
      box: [Math.min(...is) * STEP, Math.max(...is) * STEP, Math.min(...js) * STEP, Math.max(...js) * STEP],
      low: r(Math.min(...members.map((c) => c.y))),
      what: Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w),
    });
  }
  return clusters.sort((a, b) => a.box[0] - b.box[0] || a.box[2] - b.box[2]);
}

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
