// spr (paper session, local): miniature "pop-up" sprites of the REAL models for the paper_close end card.
// Same three-island setup as cls (FAR copies beside Home), daylight. Each sprite is a world-space box: everything outside
// it is clipped (renderer.clippingPlanes), the sky is hidden, and the box is drawn twice (black / white clear colour) so
// the compositor can recover alpha. Frame f: sprite floor(f / 2), key f % 2. PROBE=1 throws scene info instead.
import fs from "node:fs";
import { homeShot } from "./_home.mjs";
import { FAR, OFFS } from "./_open.mjs";
const T = JSON.parse(fs.readFileSync(new URL("./_site_table.json", import.meta.url))), HOUR = +(process.env.HOUR || 10.5);
const far = FAR.replace(JSON.stringify(OFFS), JSON.stringify(T.offs));
const NOFOG = `; for (const g of Object.values(window.__far)) g.traverse((o) => { for (const m of [].concat(o.material || [])) { m.fog = false; m.needsUpdate = true; } });`;
// w: island; box [x0, y0, z0, x1, y1, z1] island-local; az: camera azimuth in degrees (0 = looking toward -z, i.e. from the south), el: elevation.
export const SPR = JSON.parse(process.env.SPR || "null") || [
  { id: "home", w: "home", box: [-18, -0.5, -17, 11, 14, -4], az: 180, el: 14 },
  { id: "gate", w: "korea", box: [-33, -0.5, -26, -11, 14, -13], az: 0, el: 12 },
  { id: "namsan", w: "korea", box: [-42, -0.5, -37, -28, 40, -24], az: 0, el: 10 },
  ...[0, 90, 180, 270].map((az) => ({ id: "hoover" + az, top: "stanford", pad: [6.5, 0.5, 6.5, 6.5, 0.5, 6.5], az, el: 10 })),
  ...[[90, 0.1], [270, 0.1], [90, 0.3], [270, 0.3]].map(([az, y]) => ({ id: "train" + az + "_" + y, find: "^rail-(engine|coach)-baked$", pad: [0.3, -y, 0.3, 0.3, 1.5, 0.3], az, el: 6 })),
  ...[0, 90, 180, 270].map((az) => ({ id: "plane" + az, find: "^wildlife-plane-baked$", pad: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4], az, el: 50 })),
];
const PROBE = `{ const qa = window.__qa, out = { offs: {}, named: [], trios: [] }, V = qa.camera.position.constructor; for (const [k, g] of Object.entries(window.__far)) out.offs[k] = g.position.toArray().concat(g.userData.box || []);
  qa.scene.traverse((o) => { const p = new V(); o.getWorldPosition(p); const P = p.toArray().map((v) => +v.toFixed(1)); if (o.name && /train|rail|jet|plane|stairs|journey|golf|coach/i.test(o.name)) out.named.push([o.name, o.type, P, o.visible]);
    if (o.type === "Group" && o.children.length === 3 && o.children.every((c) => c.type === "Group" && c.children.length > 0)) out.trios.push([o.name, o.parent && o.parent.name, o.visible, o.children.map((c) => { const q = new V(); c.getWorldPosition(q); return q.toArray().map((v) => +v.toFixed(1)).concat(+c.rotation.y.toFixed(2)); })]); });
  out.fog = !!qa.scene.fog; out.bg = qa.scene.background ? String(qa.scene.background.isColor ? "color" : qa.scene.background.type || "tex") : null; throw new Error("PROBE " + JSON.stringify(out)); }`;
const SETUP = `${far}${NOFOG}; { const T = await import("/node_modules/three/build/three.module.js"); window.__T = T; const qa = window.__qa; window.__sky = []; qa.scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.sunShown) window.__sky.push(o); }); }`;
const FR = `{ const T = window.__T, qa = window.__qa, S = ${JSON.stringify(SPR)}, i = f, s = S[Math.min(S.length - 1, i >> 1)], k = i & 1;
  let b = s.box, o = [0, 0, 0];
  if (s.find || s.top || s.ball) { const re = s.find && new RegExp(s.find), bx = new T.Box3(), tmp = new T.Box3(), v = new T.Vector3(); let n = 0, best = null;
    if (s.ball) { let g = window.__sprBall; if (!g) qa.scene.traverse((m) => { if (!g && m.isMesh && Math.abs(m.scale.x - 0.09) < 1e-3 && m.parent && !m.parent.visible) { g = m.clone(); qa.scene.add(g); window.__sprBall = g; } }); if (g) { g.visible = true; g.frustumCulled = false; g.position.set(0, 80, 0); g.updateMatrixWorld(true); bx.setFromObject(g); n = 1; } }
    else if (re) qa.scene.traverse((m) => { if (re.test(m.name)) { n++; tmp.setFromObject(m); bx.union(tmp); } });
    else { window.__far[s.top].updateMatrixWorld(true); window.__far[s.top].traverse((m) => { const p = m.isMesh && !m.isInstancedMesh && m.geometry && m.geometry.attributes.position; if (!p || p.count > 4e6) return; for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j).applyMatrix4(m.matrixWorld); if (!best || v.y > best.y) best = v.clone(); } n++; });
      if (best) { const g = window.__far[s.top].position.y; bx.set(new T.Vector3(best.x, g, best.z), best.clone()); } }
    if (!n || bx.isEmpty()) { (window.__sprerr = window.__sprerr || []).push(s.id); bx.set(new T.Vector3(0, 500, 0), new T.Vector3(1, 501, 1)); }
    b = [bx.min.x - s.pad[0], bx.min.y - s.pad[1], bx.min.z - s.pad[2], bx.max.x + s.pad[3], bx.max.y + s.pad[4], bx.max.z + s.pad[5]]; }
  else if (s.w !== "home") o = window.__far[s.w].position.toArray();
  const x0 = b[0] + o[0], y0 = b[1] + o[1], z0 = b[2] + o[2], x1 = b[3] + o[0], y1 = b[4] + o[1], z1 = b[5] + o[2];
  (window.__sprlog = window.__sprlog || {})[s.id] = [x0, y0, z0, x1, y1, z1].map((q) => +q.toFixed(2)); if (i === 2 * S.length - 1) setTimeout(() => { throw new Error('SPRLOG ' + JSON.stringify([window.__sprlog, window.__sprerr || []])); }, 0);
  qa.gl.clippingPlanes = [new T.Plane(new T.Vector3(1, 0, 0), -x0), new T.Plane(new T.Vector3(-1, 0, 0), x1), new T.Plane(new T.Vector3(0, 1, 0), -y0), new T.Plane(new T.Vector3(0, -1, 0), y1), new T.Plane(new T.Vector3(0, 0, 1), -z0), new T.Plane(new T.Vector3(0, 0, -1), z1)];
  for (const m of window.__sky) m.visible = false; qa.scene.fog = null; qa.scene.background = new T.Color(k ? 0xffffff : 0x000000);
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], R = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, fov = 10, D = R / Math.tan((fov * Math.PI) / 360) * (s.fit || 1.02), a = (s.az * Math.PI) / 180, e = (s.el * Math.PI) / 180;
  window.__film.cam = { pos: [c[0] + D * Math.cos(e) * Math.sin(a), c[1] + D * Math.sin(e), c[2] + D * Math.cos(e) * Math.cos(a)], target: c, fov };
  if (${!!process.env.PROBE} && i === 0) ${PROBE} }`;
export default homeShot({ id: "spr", frames: 4 * SPR.length, preroll: 100000, hours: [HOUR, HOUR], warm: 20, near: 5, extraSetup: SETUP, extraFrame: FR });
