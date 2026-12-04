// kh (reveal session; runs in a checkout of film/s-home beside cls.mjs + _site_table.json): 139 frames at 30 fps.
// OUT through the keyhole of the Home kitchen door, moving forward the whole way. Starts in the black behind the door
// (the Go stone has just covered the lens): the keyhole is a point of dusk light that grows as the lens pushes up to it
// and through it (film-only black plate with the keyhole's shape cut in it, round part 64 segments, on the door's
// outer face; the near plane sits on the plate so nothing inside the house is drawn). Outside, ONE rise: the lens
// climbs away from the door and turns one way (no roll) onto paper_close's first frame, site flight table index 95
// moving back along the table at 0.519 index/frame (cls.mjs). Hour 19.2, no cast shadows, no fog on the far islands and
// cls.mjs's own warm light points (film/s-paper 04574be: one round glow per building, far-island lights depth-tested), all as in that plate.
import fs from "node:fs";
import { homeShot } from "./_home.mjs";
import { FAR, OFFS } from "./_open.mjs";
const T = JSON.parse(fs.readFileSync(new URL("./_site_table.json", import.meta.url))), N = 139, KA = +(process.env.KA || 24), END = 95, RATE = 0.519, HOUR = 19.2;
const far = FAR.replace(JSON.stringify(OFFS), JSON.stringify(T.offs)); if (far === FAR) throw new Error("OFFS not found");
const NOFOG = `; for (const g of Object.values(window.__far)) g.traverse((o) => { for (const m of [].concat(o.material || [])) { m.fog = false; m.needsUpdate = true; } });`;
// the light points are cls.mjs's own code, taken from the file so the two plates cannot drift apart
const cls = fs.readFileSync(new URL("./cls.mjs", import.meta.url), "utf8"), a0 = cls.indexOf("const HOME_B"), a1 = cls.indexOf("const A = ");
if (a0 < 0 || a1 < a0) throw new Error("cls.mjs: light points not found");
const LIGHTS = new Function(cls.slice(a0, a1) + "; return LIGHTS;")();
const K = [-10.4255, 1.460625, -7.7625]; // the keyhole on the door's outer face (_fixes.mjs __brassKnob)
const PLATE = `{ const T = await import("/node_modules/three/build/three.module.js"); const s = new T.Shape(); s.moveTo(-30, -30); s.lineTo(30, -30); s.lineTo(30, 30); s.lineTo(-30, 30); s.lineTo(-30, -30);
  const h = new T.Path(), r = 0.012, w = 0.0045, a = Math.asin(w / r); h.absarc(0, 0, r, -Math.PI / 2 + a, 1.5 * Math.PI - a, false); h.lineTo(-w * 1.5, -0.045); h.lineTo(w * 1.5, -0.045); h.closePath(); s.holes.push(h);
  const m = new T.Mesh(new T.ShapeGeometry(s, 64), new T.MeshBasicMaterial({ color: 0x000000, fog: false, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); m.position.set(${K[0]}, ${K[1]}, ${K[2]}); m.frustumCulled = false; m.renderOrder = 100; m.name = "film-keyhole-plate"; window.__qa.scene.add(m); window.__plate = m; }`;
// the site's wildlife clock (plane, birds, flags) runs on real time while the page loads: pin it so every render matches
const CLK = `{ const w = (await import("/src/game/core/wildlife.ts")).wildlifeClock; if (${process.env.KHCLK === "print"}) throw new Error("wildlifeClock " + w.seconds); w.seconds = ${+(process.env.KHCLK || 0) || "w.seconds"}; }`;
const SET = `${far}${NOFOG}; window.__qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; }); ${LIGHTS}; ${PLATE}; ${CLK}`;
const FR = `{ const TAB = ${JSON.stringify(T.tab)}, K = ${JSON.stringify(K)}, KA = ${KA}, N = ${N}, home = window.__home;
  if (!window.__khtab) { const nq = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };
    const at = (x) => { const i = Math.max(0, Math.min(TAB.length - 2, Math.floor(x))), u = x - i, a = TAB[i], b = TAB[i + 1], sg = a.quat.reduce((s, v, n) => s + v * b.quat[n], 0) < 0 ? -1 : 1;
      return { pos: a.pos.map((v, n) => v + (b.pos[n] - v) * u), quat: nq(a.quat.map((v, n) => v + (sg * b.quat[n] - v) * u)), fov: a.fov + (b.fov - a.fov) * u }; };
    const yp = (y, p) => [Math.cos(y / 2) * Math.sin(p / 2), Math.sin(y / 2) * Math.cos(p / 2), -Math.sin(y / 2) * Math.sin(p / 2), Math.cos(y / 2) * Math.cos(p / 2)];
    const E = at(${END}), v1 = at(${END - RATE}).pos.map((v, i) => v - E.pos[i]), fw = (q) => { const [x, y, z, w] = q; return [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))]; };
    const f1 = fw(E.quat), Y1 = Math.atan2(-f1[0], -f1[2]), P1 = Math.asin(f1[1]), Y0 = Math.PI, n = N - 1 - KA, RT = Math.log(3 / 0.02) / KA;
    const pA = [K[0], K[1], K[2] + 0.02], mA = [0, 0, 10], tab = [], G0 = [K[0], K[1], K[2] + 10], G1 = E.pos.map((v, i) => v - f1[i] * E.pos[1] / f1[1]); let lastY = Y0, lastP = 0;
    for (let j = 0; j < N; j++) { if (j < KA) { const d = 3 * Math.exp(-RT * j) - 0.02; tab.push({ pos: [K[0], K[1], K[2] - d], quat: yp(Y0, 0), fov: 43.5, d }); continue; }
      const u = (j - KA) / n, u2 = u * u, u3 = u2 * u, h = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2];
      let pos = pA.map((v, i) => h[0] * v + h[1] * mA[i] + h[2] * E.pos[i] + h[3] * v1[i] * n); const e = u2 * (3 - 2 * u);
      // the lens stays on the plaza in front of the door while it climbs past it: the turn goes one way (unwrapped), the
      // tilt only ever goes down (held once it reaches the end tilt), no roll; over the last 30 frames the pose settles onto the table's own path
      const g = G0.map((v, i) => v + (G1[i] - v) * e), dd = g.map((v, i) => v - pos[i]); let Y = Math.atan2(-dd[0], -dd[2]); while (Y - lastY > Math.PI) Y -= 2 * Math.PI; while (Y - lastY < -Math.PI) Y += 2 * Math.PI; lastY = Y;
      lastP = Math.min(lastP, Math.max(P1, Math.atan2(dd[1], Math.hypot(dd[0], dd[2]))));
      let quat = yp(Y, lastP), fov = 43.5 + (E.fov - 43.5) * e; const w = Math.max(0, 1 - (N - 1 - j) / 30), ww = w * w * (3 - 2 * w), X = at(${END} + ${RATE} * (N - 1 - j));
      pos = pos.map((v, i) => v + (X.pos[i] - v) * ww); const sg = quat.reduce((s, v, i) => s + v * X.quat[i], 0) < 0 ? -1 : 1; quat = nq(quat.map((v, i) => v + (sg * X.quat[i] - v) * ww)); fov += (X.fov - fov) * ww;
      tab.push({ pos, quat, fov, d: -1 }); }
    window.__khtab = tab; window.__khend = { last: tab[N - 1], prev: tab[N - 2], first: tab[0], paper0: E }; }
  const X_ = Math.max(0, Math.min(N - 1, t * 30)), i_ = Math.min(N - 2, Math.floor(X_)), u_ = X_ - i_, a_ = window.__khtab[i_], b_ = window.__khtab[i_ + 1], L_ = (p, q) => p.map((v, n) => v + (q[n] - v) * u_), lq = L_(a_.quat, b_.quat), ll = Math.hypot(...lq);
  const c = { pos: L_(a_.pos, b_.pos), quat: lq.map((v) => v / ll), fov: a_.fov + (b_.fov - a_.fov) * u_ }, d = K[2] - c.pos[2]; // sub-frame time for the motion blur
  window.__plate.visible = d > 0; home.near = d > 0.002 ? Math.max(0.001, d - 0.001) : 0.05; window.__film.cam = { pos: c.pos, quat: c.quat, fov: c.fov, near: home.near };
  if (${!!process.env.KHDBG}) throw new Error("khtab " + JSON.stringify(window.__khend)); }`;
export default homeShot({ id: "kh", frames: 2 * N, preroll: 100000, hours: [HOUR, HOUR], warm: 20, near: 0.3, extraSetup: SET, extraFrame: FR });
