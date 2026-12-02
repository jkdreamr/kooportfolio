// Lists the vault meshes near the camera line just inside the doorway (the object that left frame bottom-left in s10).
import { enterVault } from "../shots/_stanford.mjs";
const list = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, c = new V(), s = new V(), out = [];
  S.traverse((o) => { if (!o.isMesh || !o.geometry) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); bb.getCenter(c); bb.getSize(s);
    if (Math.abs(c.x) < 4 && c.z > 5 && c.z < 13 && s.x < 30 && c.y < 1.2) out.push([o.name || o.parent?.name || "", o.isInstancedMesh ? "inst" + o.count : "", ...c.toArray().map((v) => +v.toFixed(2)), ...s.toArray().map((v) => +v.toFixed(2)), o.material?.color?.getHexString?.()]); });
  return out; })()`;
const plan = [{ run: 1 }, { eval: list }, { shot: "vault_blank", cam: { pos: [0, 5.5, 9], target: [0, 0, 8.99], fov: 70 } }, { shot: "vault_f62", cam: { pos: [0, 1.77, 10.8], target: [0, 1.84, 9.8], fov: 70, near: 0.06 } }, { shot: "vault_top", cam: { pos: [0, 5.5, 9], target: [0, 0, 8.99], fov: 70, near: 0.06 } }];
plan.setup = enterVault; plan.settle = 3000;
export default plan;
