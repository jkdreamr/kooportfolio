// j4: the IN join and the plaza run as one move. The camera starts inside a paper lantern (flat #FF7A1A) and
// flies straight backward away from it, west across the Sejong plaza at head height, the lantern held at the
// frame centre and shrinking. It backs out under a neon sign that stands across the plaza; the sign comes into
// frame above the lantern and loses its left word every quarter beat (7 frames). Then the walker (the site's
// round-headed avatar) steps in from the left until its head fills the whole lens: the join to the subway.
// One straight line, constant speed, heading fixed. [launch-films device 4, MacBook Pro 63.30-64.30]
// Film-only set dressing, added at capture time (nothing under src/): the lantern, the sign (three word meshes
// on a gantry) and the scripted crossing, which is played by the site's own avatar rig.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, LANTERN, lanternSrc } from "./_rings.mjs";

export const WORDS = ["WELCOME", "TO", "SEOUL"];
const FRAMES = 128, LEN = 17.5, B = [-24.5, LANTERN.centre[1], -8.0];
const A = LANTERN.centre, L = Math.hypot(B[0] - A[0], B[2] - A[2]), d = [(B[0] - A[0]) / L, (B[2] - A[2]) / L];
const at = (m) => [A[0] + d[0] * m, A[1], A[2] + d[1] * m];
// HEAD: the avatar's head centre above its origin and its radius (measured on stills). The figure grows 3x as it
// closes (film-only) so the head covers the lens corners; it ends 3 cm off the lens. The rig's pose is animated in
// its shader: `lean` is how far the running pose carries the head forward and down (model units, off stills).
const HEAD = { y: Number(process.env.J4_HEAD_Y ?? 0.98), r: Number(process.env.J4_HEAD_R ?? 0.2), grow: 3, up: 1.157, lean: [0.07, 0.03] };
const SIGN = { x: at(5)[0], z: at(5)[2], y: 2.45, rot: Math.atan2(d[0], d[1]), words: WORDS, drop: [96, 103], cross: [108, 122], head: HEAD, camY: A[1] };
const table = ringTable("j4", at(0.12), at(0.12 + LEN), A, { frames: FRAMES, fov: 68 });
table.forEach((c, f) => { if (f >= SIGN.cross[0]) c.near = 0.02; });

const shot = koreaFlight({
  id: "j4",
  frames: FRAMES,
  table,
  // The real flock lifts when the walker comes within 3 m: the hidden avatar is put inside that radius (far side,
  // out of reach of the "Scatter" prop so no prompt opens) so the birds climb through lens height as we pass.
  tick: new Function("t", "f", "fps", "k", `const C = ${JSON.stringify({ ...SIGN, d })};
    ${lanternSrc}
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
      S.onBeforeRender = function (...a) { before.apply(this, a); const w = k.state.walk, p = S.getObjectByName("village-player"); if (w && p) { p.position.set(w[0], w[3], w[1]); p.scale.setScalar(w[4]); p.rotation.set(0, w[2], 0); p.updateMatrixWorld(true); } };
    }
    if (t >= 0.2 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -8.9); }
    k.state.words.forEach((o, i) => { o.visible = i >= (F >= C.drop[1] ? 2 : F >= C.drop[0] ? 1 : 0); });
    const u = (F - C.cross[0]) / (C.cross[1] - C.cross[0]);
    k.showAvatar = u >= 0;
    if (u >= 0) {
      // Left to right across the lens and in toward it; from u = 1 the head sits on the lens axis, 3 cm off the glass.
      const c = k.cam(t).pos, e = Math.min(1, u), s = 1 - (1 - e) * (1 - e), g = 1 + (C.head.grow - 1) * s, lat = -1.7 * (1 - s) - C.head.lean[0] * g * s, g0 = 1 + (C.head.grow - 1) * s, ahead = 1.3 + (C.head.r * g + 0.03 - 1.3) * s, r = [C.d[1], -C.d[0]];
      k.state.walk = [c[0] - C.d[0] * ahead + r[0] * lat, c[2] - C.d[1] * ahead + r[1] * lat, Math.atan2(r[0], r[1]), C.camY - C.head.y - C.head.up * (g - 1) + C.head.lean[1] * g * s, g];
    } else k.state.walk = null;
  `),
});
shot.preroll = 64; // resumed renders replay the whole shot so the walker's pose matches a straight-through render
export default shot;
