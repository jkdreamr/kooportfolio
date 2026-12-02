// Which objects actually draw the lamp at (12.34, 35.63)? Lists every mesh with geometry there, with its ancestry visibility and material.
import { enterStanford } from "../shots/_stanford.mjs";
const scan = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, v = new V(), out = [];
  let M = null; S.traverse((o) => { if (!M && o.isMesh) M = o.matrixWorld.constructor; }); const m = new M(), w = new M();
  S.traverse((o) => { if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !o.geometry?.attributes?.position) return; const p = o.geometry.attributes.position; let n = 0;
    const hit = (mw) => { let k = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mw); if (Math.hypot(v.x - 12.34, v.z - 35.63) < 0.3 && v.y > 0.3) k++; } return k; };
    if (o.isInstancedMesh) { if (p.count > 20000) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); n += hit(w); } } else n = hit(o.matrixWorld);
    if (!n) return; let vis = true, chain = []; for (let a = o; a; a = a.parent) { if (!a.visible) vis = false; chain.push((a.name || a.type) + (a.visible ? "" : "(hidden)")); }
    const mt = Array.isArray(o.material) ? o.material[0] : o.material;
    out.push({ n, type: o.type + (o.isInstancedMesh ? ":inst" + o.count : "") + (o.isBatchedMesh ? ":batched" : ""), vis, chain: chain.slice(0, 5).join(" < "), verts: p.count, attr: p.constructor.name + (p.isInterleavedBufferAttribute ? ":il" : ""), arr: p.array?.constructor.name, norm: p.normalized, mat: mt?.type, mvis: mt?.visible, colorWrite: mt?.colorWrite, layers: o.layers.mask, draw: [o.geometry.drawRange.start, o.geometry.drawRange.count], idx: o.geometry.index?.count, ro: o.renderOrder }); });
  return out; })()`;
const plan = [{ run: 1 }, { eval: scan }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
