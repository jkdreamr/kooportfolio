// Lawn coverage census: which walkable metre cells of Home and Stanford have
// something drawn on them (a prop, a tree, a lamp, a building's edge).
//
//   node scripts/qa/fill-coverage.mjs [--dist=dist/client] [--worlds=home,stanford]
//                                     [--out=tests/fixtures/fill-coverage.json]
//
// Runs against a QA production build (see the top of scripts/qa/smoke.mjs).
// For every standable point of a 1 m grid it casts a ray straight down and
// marks the cell "#" when it meets something 0.3–8 m above the walker's
// floor (props, crowns, canopies; not lawn, paths, grass or water), "."
// when it is open, " " when the walker cannot stand there. Villagers and
// animals move, so they never count. tests/fillCoverage.test.ts reads the
// file: no open lawn may lie farther than its threshold from anything.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { args, launch, serve, gatedContext, waitForGame, sleep } from "./lib.mjs";

const arg = args("FILL");
const worlds = String(arg("worlds", "home,stanford")).split(",");
const out = String(arg("out", "tests/fixtures/fill-coverage.json"));
const server = await serve({ dir: String(arg("dist", "dist/client")), port: Number(arg("port", 0)) });
const browser = await launch();
const result = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
try {
  for (const world of worlds) {
    const seed = { version: 1, revision: 0, coins: 0, xp: 0, position: [0, 5], world, upgrades: { boathouse: 1, garden: 1 }, color: "#6f8670", hat: true, bestRace: null, bestBasket: 0, memories: [], rewards: [] };
    const { context } = await gatedContext(browser, server.base, { viewport: { width: 800, height: 600 } }, { seed });
    const page = await context.newPage();
    await page.goto(`${server.base}/play?tier=medium`);
    await waitForGame(page);
    // Lazy art (life, the lawn dressing) settles in after the first frames.
    await sleep(15000);
    result[world] = await page.evaluate(census, world);
    console.log(`${world}: ${result[world].rows.length} rows`);
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1) + "\n");
console.log(`wrote ${out}`);

/** In the page: the 1 m grid, as rows of "#", "." and " " from (x0, z0). */
function census(world) {
  const q = window.__qa;
  const T = q.water.THREE;
  const W = q.walk;
  const SKIP = /grass|terrain|ground|island-|underside|water|lake|road|path|paving|shadow|sky|cloud|label|village-npcs|wildlife|village-player|village-fill-fx/i;
  const meshes = [];
  q.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const m = [].concat(o.material)[0];
    if (!m || m.visible === false || m.colorWrite === false || (m.transparent && m.opacity < 0.05)) return;
    for (let c = o; c; c = c.parent) {
      if (!c.visible && !c.userData.baked) return;
      if (c === q.player || (c.name && SKIP.test(c.name))) return;
    }
    meshes.push(o);
  });
  const CELL = 4, bins = new Map(), box = new T.Box3();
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
    for (let x = Math.floor(Math.max(-90, box.min.x) / CELL); x <= Math.floor(Math.min(90, box.max.x) / CELL); x++)
      for (let z = Math.floor(Math.max(-60, box.min.z) / CELL); z <= Math.floor(Math.min(105, box.max.z) / CELL); z++) {
        const k = x * 1000 + z;
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(o);
      }
  }
  const rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0), origin = new T.Vector3();
  const cell = (x, z) => {
    if (!W.canStand(x, z, world)) return " ";
    const g = W.terrainHeightAt(x, z, world) + W.walkHeightAt(x, z, world);
    origin.set(x, g + 12, z);
    rc.set(origin, down);
    for (const hit of rc.intersectObjects(bins.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [], false)) {
      const y = hit.point.y - g;
      if (y > 0.3 && y < 8) return "#";
    }
    return ".";
  };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let x = -85; x <= 85; x++)
    for (let z = -58; z <= 103; z++)
      if (W.canStand(x, z, world)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
  const rows = [];
  for (let z = z0; z <= z1; z++) {
    let row = "";
    for (let x = x0; x <= x1; x++) row += cell(x, z);
    rows.push(row.replace(/ +$/, ""));
  }
  return { x0, z0, rows };
}
