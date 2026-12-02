// What draws the villagers? Lists the village-npcs subtree (types, instance counts, world positions near the s11 basin).
import { enterStanford } from "../shots/_stanford.mjs";
const list = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, c = new V(), out = [];
  const root = S.getObjectByName("village-npcs"); if (!root) return "no village-npcs";
  let M = null; S.traverse((o) => { if (!M && o.isMesh) M = o.matrixWorld.constructor; }); const m = new M(), w = new M();
  const walk = (o, d) => { if (d > 3) return; c.setFromMatrixPosition(o.matrixWorld); const row = [d, o.type, o.name, o.children.length, o.visible, ...c.toArray().map((v) => +v.toFixed(1))];
    if (o.isInstancedMesh) { row.push("count" + o.count); const near = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); w.multiplyMatrices(o.matrixWorld, m); c.setFromMatrixPosition(w); if (Math.abs(c.z - 21.7) < 4 && c.x > 8 && c.x < 50) near.push([i, +c.x.toFixed(1), +c.z.toFixed(1)]); } row.push(JSON.stringify(near)); }
    if (o.isBatchedMesh) row.push("batched"); if (o.isSkinnedMesh) row.push("skinned");
    out.push(row.join(" ")); if (out.length < 120) for (const k of o.children) walk(k, d + 1); };
  walk(root, 0); return out; })()`;
const plan = [{ run: 1 }, { eval: list }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
