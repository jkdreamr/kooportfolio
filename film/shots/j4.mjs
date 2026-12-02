// j4: slam into neon night. One straight line west across the Sejong plaza at head height: between two granite
// planters, a lamp post 0.6 m off the lens, the kiosks on the right, past the statue flock as it lifts, at a neon sign that stands across the plaza.
// The sign loses its left word every quarter beat (7 frames) as it grows, then a walker crosses the lens left
// to right in 14 frames and the cut to the subway sits on the covered frame.
// [Zelda 2:47; launch-films device 4, MacBook Pro 63.30-64.30]
// Film-only set dressing, added at capture time (nothing under src/): the sign (three word meshes on a gantry)
// and the scripted crossing, which is played by the site's own avatar rig.
import { koreaFlight } from "./_korea_night.mjs";

export const WORDS = ["WELCOME", "TO", "SEOUL"];
const A = [-6, 1.1, -8.75], B = [-24.5, 1.1, -8.0];
const L = Math.hypot(B[0] - A[0], B[2] - A[2]), d = [(B[0] - A[0]) / L, (B[2] - A[2]) / L];
const SIGN = { x: A[0] + d[0] * 19.2, z: A[2] + d[1] * 19.2, y: 2.45, rot: Math.atan2(-d[0], -d[1]), words: WORDS, drop: [84, 91], cross: [95, 108] };

export default koreaFlight({
  id: "j4",
  frames: 112,
  points: [A, B],
  flight: { fov: 68, posSmooth: 0, dirSmooth: 0, pitch: 0.05 },
  // The real flock lifts when the walker comes within 3 m: the hidden avatar is put inside that radius (far side,
  // out of reach of the "Scatter" prop so no prompt opens) so the birds climb through lens height as we arrive.
  tick: new Function("t", "f", "fps", "k", `const C = ${JSON.stringify({ ...SIGN, d })};
    const S = __qa.scene, F = t * 60;
    if (!k.state.set) {
      k.state.set = true;
      let Mesh, Box, base;
      S.traverse((o) => { if (o.type === "Mesh" && !o.isInstancedMesh && !o.isSkinnedMesh && !Mesh) Mesh = o.constructor; if (o.geometry && o.geometry.type === "BoxGeometry" && !Box) Box = o.geometry.constructor; if (!base && o.type === "Mesh" && o.material && o.material.emissive && o.material.map) base = o.material; });
      const g = new S.constructor(); g.name = "film-sign"; g.position.set(C.x, 0, C.z); g.rotation.y = C.rot; S.add(g);
      const add = (m, w, h, dp, x, y, z) => { const o = new Mesh(new Box(w, h, dp), m); o.position.set(x, y, z); o.frustumCulled = false; g.add(o); return o; };
      const steel = base.clone(); steel.map = null; steel.transparent = false; steel.opacity = 1; steel.depthWrite = true; steel.alphaTest = 0; steel.vertexColors = false; steel.visible = true; steel.needsUpdate = true; steel.color.set("#15171c"); steel.emissive.set("#000000");
      const H = 0.6, GAP = 0.4, sizes = C.words.map((w) => { const c = document.createElement("canvas"), x = c.getContext("2d"); x.font = "900 200px Arial Black, Arial, sans-serif"; return x.measureText(w).width / 200 * H * 0.78; });
      const W = sizes.reduce((a, b) => a + b, 0) + GAP * (C.words.length - 1);
      add(steel, 0.16, C.y + 0.9, 0.16, -W / 2 - 0.5, (C.y + 0.9) / 2, 0); add(steel, 0.16, C.y + 0.9, 0.16, W / 2 + 0.5, (C.y + 0.9) / 2, 0);
      add(steel, W + 1.16, 0.12, 0.12, 0, C.y + 0.78, 0); add(steel, W + 1.16, 0.12, 0.12, 0, C.y - 0.78, 0);
      let x0 = -W / 2;
      k.state.words = C.words.map((word, i) => {
        const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 * (H * 1.3) / (sizes[i] + 0.3));
        const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
        x.textAlign = "center"; x.textBaseline = "middle"; x.font = "900 " + Math.round(c.height * 0.6) + "px Arial Black, Arial, sans-serif";
        const col = ["#ff3d8b", "#ffffff", "#3fe0ff"][i % 3];
        x.shadowColor = col; x.shadowBlur = c.height * 0.14; x.fillStyle = col; for (let n = 0; n < 3; n++) x.fillText(word, c.width / 2, c.height / 2, c.width * 0.92);
        x.shadowBlur = 0; x.fillStyle = "#fff"; x.globalAlpha = 0.55; x.fillText(word, c.width / 2, c.height / 2, c.width * 0.92);
        const tex = base.map.clone(); tex.source = new base.map.source.constructor(c); tex.repeat.set(1, 1); tex.offset.set(0, 0); tex.rotation = 0; tex.wrapS = tex.wrapT = 1001; tex.flipY = true; tex.needsUpdate = true;
        const m = base.clone(); m.map = null; m.transparent = false; m.opacity = 1; m.depthWrite = true; m.alphaTest = 0; m.vertexColors = false; m.visible = true; m.needsUpdate = true; m.color.set("#000000"); m.emissive.set("#ffffff"); m.emissiveMap = tex; m.emissiveIntensity = 1.5;
        const o = add([steel, steel, steel, steel, m, steel], sizes[i] + 0.3, H * 1.3, 0.05, x0 + sizes[i] / 2, C.y, 0.09);
        x0 += sizes[i] + GAP; return o;
      });
      const before = S.onBeforeRender;
      S.onBeforeRender = function (...a) { before.apply(this, a); const w = k.state.walk, p = S.getObjectByName("village-player"); if (w && p) { p.position.set(w[0], p.position.y, w[1]); p.rotation.set(0, w[2], 0); p.updateMatrixWorld(true); } };
    }
    if (t >= 0.4 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -8.9); }
    k.state.words.forEach((o, i) => { o.visible = i >= (F >= C.drop[1] ? 2 : F >= C.drop[0] ? 1 : 0); });
    const u = (F - C.cross[0]) / (C.cross[1] - C.cross[0]);
    k.showAvatar = u >= 0;
    if (u >= 0) {
      const c = k.cam(t).pos, e = Math.min(1, u), lat = -1.5 * (1 - e) + Math.max(0, u - 1) * 0.08, ahead = 1.0 - 0.72 * e, r = [-C.d[1], C.d[0]];
      k.state.walk = [c[0] + C.d[0] * ahead + r[0] * lat, c[2] + C.d[1] * ahead + r[1] * lat, Math.atan2(r[0], r[1])];
    } else k.state.walk = null;
  `),
});
