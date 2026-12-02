// ASCII plan of everything between 0.3 and 6 m up around the tower alley (x -4..14, z 34..52, 0.5 m cells; digit = max height in m).
import { enterStanford } from "../shots/_stanford.mjs";
const scan = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V(); const g = {};
  S.traverse((o) => { if (!o.isMesh || !o.geometry || o.isSkinnedMesh || o.isInstancedMesh || !o.visible) return; const p = o.geometry.attributes.position; if (!p) return;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 0.3 || v.y > 9 || v.x < -4 || v.x > 14 || v.z < 34 || v.z > 52) continue; const k = Math.floor(v.x * 2) + "," + Math.floor(v.z * 2); g[k] = Math.max(g[k] || 0, v.y); } });
  const rows = []; for (let z = 103; z >= 68; z--) { let r = (z / 2).toFixed(1).padStart(5) + " "; for (let x = -8; x < 28; x++) { const h = g[x + "," + z]; r += h ? String(Math.min(9, Math.floor(h))) : "."; } rows.push(r); } return rows; })()`;
const plan = [{ run: 1 }, { eval: scan }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
