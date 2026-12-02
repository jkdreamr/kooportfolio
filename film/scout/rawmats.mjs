// Lists the ShaderMaterial meshes in the Home scene (name path, side, bounding radius, transparent) for popup.mjs.
import { LIB } from "../shots/_home.mjs";
const q = `(() => { const out = []; window.__qa.scene.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m && m.isShaderMaterial) { let s = ""; for (let p = o; p; p = p.parent) s += (p.name || p.type) + "/"; o.geometry.computeBoundingSphere(); out.push([s.slice(0, 70), m.side, Math.round(o.geometry.boundingSphere.radius * o.scale.x), m.transparent, m.depthWrite]); } }); return "RAW" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500, run: 5 }, { eval: q }];
