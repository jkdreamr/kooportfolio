// Lists the vault meshes around the doorway (the striped wedges at both frame edges on the first full vault frame of s10).
import { enterVault } from "../shots/_stanford.mjs";
const list = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, c = new V(), s = new V(), out = [];
  let M = null; S.traverse((o) => { if (!M && o.isMesh) M = o.matrixWorld.constructor; }); const m = new M(), w = new M();
  S.traverse((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const one = (mw, tag) => { const bb = g.boundingBox.clone().applyMatrix4(mw); bb.getCenter(c); bb.getSize(s);
      if (Math.abs(c.x) < 3.2 && c.z > 10.5 && c.z < 14 && s.x < 30) out.push([o.name || o.parent?.name || "", tag, ...c.toArray().map((v) => +v.toFixed(2)), ...s.toArray().map((v) => +v.toFixed(2)), o.material?.color?.getHexString?.()]); };
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); one(w, "inst" + i); } } else one(o.matrixWorld, ""); });
  return out; })()`;
const plan = [{ run: 1 }, { eval: list }];
plan.setup = enterVault; plan.settle = 3000;
export default plan;
