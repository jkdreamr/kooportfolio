// Geometry scan for the s1/s2 line: wall x-positions and roof heights around the tower alley, and tall thin things (posts, trunks) on the Oval.
import { enterStanford } from "../shots/_stanford.mjs";
const scan = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V(), c = new V(), s = new V();
  const M = seedM(); function seedM() { let m = null; S.traverse((o) => { if (!m && o.isMesh) m = o.matrixWorld.constructor; }); return m; }
  const alley = {}, roofL = [0, 0], roofR = [0, 0], thin = [];
  const each = (o, mw) => { const p = o.geometry.attributes.position; if (!p) return; const bb = o.geometry.boundingBox.clone().applyMatrix4(mw); bb.getCenter(c); bb.getSize(s);
    if (s.y > 1.4 && s.x < 1.6 && s.z < 1.6 && c.x > 7 && c.x < 32 && c.z > 21 && c.z < 43) thin.push([+c.x.toFixed(2), +c.z.toFixed(2), +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)]);
    if (bb.max.x < 3 || bb.min.x > 13 || bb.max.z < 41 || bb.min.z > 50) return;
    const st = Math.max(1, Math.floor(p.count / 60000));
    for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(mw);
      if (v.z > 42.6 && v.z < 47.4) { if (v.y > 0.5 && v.y < 2.2 && v.x > 6 && v.x < 10.5) { const k = v.x.toFixed(1); alley[k] = (alley[k] || 0) + 1; }
        if (v.x > 4 && v.x < 7.4 && v.y > roofL[0]) roofL[0] = v.y; if (v.x > 8.5 && v.x < 12.5 && v.y > roofR[0]) roofR[0] = v.y; } } };
  S.traverse((o) => { if (!o.isMesh || !o.geometry || o.isSkinnedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    if (o.isInstancedMesh) { const m = new M(), w = new M(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); each(o, w); } } else each(o, o.matrixWorld); });
  return { alley: Object.keys(alley).sort((a, b) => a - b).map((k) => k + ":" + alley[k]).join(" "), roofL: roofL[0], roofR: roofR[0], thin: thin.sort((a, b) => a[0] - b[0]) }; })()`;
const plan = [{ run: 1 }, { eval: scan }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
