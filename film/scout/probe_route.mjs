// Geometry scan for the v6 alley route: (1) Hoover Tower's profile (per 1 m of height: x/z extent of everything within
// 4 m of the door face), (2) everything within 1.3 m of the s1+s2 line between 0.5 and 2.4 m up, by 0.5 m cell, with the mesh it belongs to.
import { enterStanford } from "../shots/_stanford.mjs";
import { tables } from "../shots/_stanford_steady.mjs";
import { alleyFix } from "../shots/_stanford_fix.mjs";
const line = tables.s12.filter((_, i) => i % 3 === 0).map((c, i) => [c.pos[0], c.pos[1], c.pos[2], i * 3]).filter((p) => p[1] < 3);
const scan = `(() => { const L = ${JSON.stringify(line)}; const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V();
  let M = null; S.traverse((o) => { if (!M && o.isMesh) M = o.matrixWorld.constructor; });
  const tower = {}, near = {};
  const each = (o, mw, tag) => { const p = o.geometry.attributes.position; if (!p) return; const bb = o.geometry.boundingBox.clone().applyMatrix4(mw);
    if (bb.max.x < 0 || bb.min.x > 32 || bb.max.z < 24 || bb.min.z > 60) return; const st = Math.max(1, Math.floor(p.count / 200000));
    for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(mw);
      if (v.x > 1 && v.x < 9 && v.z > 51 && v.z < 60 && v.y > 1) { const k = Math.floor(v.y), t = tower[k] || (tower[k] = [99, -99, 99, -99, 0]); t[0] = Math.min(t[0], v.x); t[1] = Math.max(t[1], v.x); t[2] = Math.min(t[2], v.z); t[3] = Math.max(t[3], v.z); t[4]++; }
      if (v.y > 0.5 && v.y < 2.4) { let best = 9, bf = 0; for (const q of L) { const d = Math.hypot(v.x - q[0], v.z - q[2]); if (d < best) { best = d; bf = q[3]; } }
        if (best < 1.6) { const k = (Math.round(v.x * 2) / 2) + "," + (Math.round(v.z * 2) / 2), n = near[k] || (near[k] = { n: 0, d: 9, f: bf, tags: {} }); n.n++; if (best < n.d) { n.d = +best.toFixed(2); n.f = bf; } n.tags[tag] = (n.tags[tag] || 0) + 1; } } } };
  S.traverse((o) => { if (!o.isMesh || !o.geometry || o.isSkinnedMesh || !o.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const tag = (o.isInstancedMesh ? "I:" : "M:") + (o.name || o.parent?.name || "?") + ":" + (o.geometry.attributes.position?.count || 0);
    if (o.isInstancedMesh) { const m = new M(), w = new M(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); each(o, w, tag + "#" + i); } } else each(o, o.matrixWorld, tag); });
  return { tower: Object.keys(tower).sort((a, b) => a - b).map((k) => k + ": x " + tower[k][0].toFixed(2) + ".." + tower[k][1].toFixed(2) + " z " + tower[k][2].toFixed(2) + ".." + tower[k][3].toFixed(2) + " n" + tower[k][4]),
    near: Object.entries(near).sort((a, b) => a[1].f - b[1].f).map(([k, n]) => "f" + n.f + " [" + k + "] d" + n.d + " n" + n.n + " " + Object.entries(n.tags).sort((a, b) => b[1] - a[1]).slice(0, 2).map((t) => t[0]).join(" / ")) }; })()`;
const plan = [{ run: 1 }, { eval: `(${alleyFix})(0), window.__fixLog` }, { run: 1 }, { eval: scan }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
