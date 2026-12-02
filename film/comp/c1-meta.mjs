// Writes meta.json for a c1 plate: per frame, the island's bounding box projected to the screen
// (tl, tr, br, bl in 0..1, padded), from the same pure camera function the plate was shot with.
// usage: node film/comp/c1-meta.mjs <world> <frames dir> [--fps 30] [--w 960 --h 540]
import fs from "node:fs";
import path from "node:path";
import { WORLDS, camAt } from "../shots/_c1.mjs";
const [world, dir] = process.argv.slice(2), fps = 30, asp = 16 / 9, W = WORLDS[world];
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const n = fs.readdirSync(dir).filter((f) => /^f\d+\.png$/.test(f)).length, meta = [];
for (let i = 0; i < n; i++) {
  const c = camAt(i / fps, W), f = norm(sub(c.target, c.pos)), r = norm(cross(f, [0, 1, 0])), up = cross(r, f), k = 1 / Math.tan((c.fov * Math.PI) / 360);
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of W.y) {
    const d = sub([W.c[0] + sx * W.r[0], y, W.c[2] + sz * W.r[1]], c.pos), z = Math.max(0.01, dot(d, f)), X = 0.5 + (dot(d, r) / z) * k / asp / 2, Y = 0.5 - (dot(d, up) / z) * k / 2;
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
  }
  const p = 12 / 960; x0 -= p; x1 += p; y0 -= p * asp; y1 += p * asp;
  meta.push({ box: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
}
fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
console.log(world, n, "frames", JSON.stringify(meta[n - 1].box.map((q) => q.map((v) => +v.toFixed(2)))));
