import { LIB } from "../shots/_home.mjs";
import { FAR } from "../shots/_open.mjs";
export default [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(6.0); 1" }, { wait: 1000, run: 5 },
  { eval: `(async () => { const film = window.__film, qa = window.__qa, home = window.__home; ${FAR}; const T = await import("/node_modules/three/build/three.module.js"); const out = { fog: qa.scene.fog && [qa.scene.fog.near, qa.scene.fog.far, qa.scene.fog.color.getHexString()], odd: {} };
    for (const [w, g] of Object.entries(window.__far)) { g.updateMatrixWorld(true); for (const m of g.children) { const b = new T.Box3().setFromObject(m), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()); const dx = c.x - g.position.x, dz = c.z - g.position.z - 22; const r = Math.hypot(dx, dz);
      if (r > 95 || c.y < -25 || c.y > 40 || Math.max(s.x, s.z) > 150) { const k = w + ":" + (m.name || "?").slice(0, 60) + ":" + m.material.type; out.odd[k] = (out.odd[k] || 0) + 1; } } }
    return JSON.stringify(out); })()` }
];
