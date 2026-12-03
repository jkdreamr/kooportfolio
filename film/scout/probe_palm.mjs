// Scout: what stands (trunks: vertices 1..2.5 m up) near the s12 line where it comes down to the title (x 6..15, z 32..42).
import { enterStanford } from "../shots/_stanford.mjs";
const scan = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V(); const cells = {}; let n = 0;
  S.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes.position || o.isSkinnedMesh || !o.visible) return; n++; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.x < 9.5 || v.x > 12.5 || v.z < 32.5 || v.z > 35 || v.y < 0.6) continue; const k = Math.round(v.x * 4) / 4 + "," + Math.round(v.z * 4) / 4; const c = (cells[k] ||= [0, 0, 0]); if (v.y < 2.5) c[0]++; c[1] = Math.max(c[1], +v.y.toFixed(1)); c[2]++; } });
  return "SCAN" + n + JSON.stringify(Object.entries(cells).filter(([k, c]) => c[0] > 0)); })()`;
import { pageSetup } from "../shots/_stanford.mjs";
const setup = async (page) => { await enterStanford(17.6)(page); console.log(await page.evaluate(scan)); };
export default { id: "ppalm", frames: 1, pageSetup, setup, frame: `(t, f) => { __film.cam = { pos: [9, 30, 37], target: [9, 0, 37.01], roll: 0, fov: 40, near: 0.06 }; }`, preroll: 0 };
