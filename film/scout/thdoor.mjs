// Which meshes hold the theater's two door leaves (world box x -25.4..-22.6, y 0.6..3.3, z -21.3..-20.9), and where the
// villagers are relative to the h3 line during the shot (after the 20 s warm-up, every 0.5 s for 4 s).
import { LIB } from "../shots/_home.mjs";
const info = `(async () => { const T = await import("/node_modules/three/build/three.module.js"); const out = { meshes: [], npc: {} }; const v = new T.Vector3();
  __qa.scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return; const p = o.geometry.attributes.position; if (p.count > 400000) return; o.updateWorldMatrix(true, false); const zs = {}; let n = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.x > -25.45 && v.x < -22.55 && v.y > 0.25 && v.y < 3.35 && v.z > -21.32 && v.z < -20.9) { n++; const k = v.x.toFixed(2) + "," + v.y.toFixed(2) + "," + v.z.toFixed(2); zs[k] = (zs[k] || 0) + 1; } }
    if (n) { let chain = [], q = o; while (q && chain.length < 5) { chain.push(q.name || q.type); q = q.parent; } out.meshes.push({ chain: chain.join("<"), count: p.count, idx: !!o.geometry.index, n, pts: Object.keys(zs).slice(0, 60) }); } });
  const m = await import("/src/game/core/npcState.ts"); const es = m.activeNpcCrowd("home"); __home.warm(20); __home.skip = true;
  for (let i = 0; i <= 8; i++) { for (const e of es) (out.npc[e.npc.id] ||= []).push([+e.actor.x.toFixed(1), +e.actor.z.toFixed(1)]); for (let k = 0; k < 15; k++) __film.step(1000 / 30); }
  __home.skip = false; return "THD" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500, run: 5 }, { eval: info }];
