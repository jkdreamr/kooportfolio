// j4: head-height run east across the Sejong plaza toward the neon street, one straight line at constant speed,
// lens along the line. On the last half second the walker (the site's round-headed avatar) steps in from the
// left until its head fills the whole lens: the cut to the subway stairs.
// Film-only, added at capture time (nothing under src/): the scripted crossing, played by the site's own avatar rig.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable } from "./_rings.mjs";

const FRAMES = 112, SPEED = 8.2, A = [-6, 1.16, -8.75], B = [-24.5, 1.16, -8.0];
const L = Math.hypot(B[0] - A[0], B[2] - A[2]), d = [(B[0] - A[0]) / L, (B[2] - A[2]) / L]; // d points back up the line (west)
const at = (m) => [A[0] + d[0] * m, A[1], A[2] + d[1] * m];
// HEAD: the avatar's head centre above its origin and its radius (measured on stills). The figure grows 3x as it
// closes (film-only) so the head covers the lens corners; it ends 3 cm off the lens. The rig's pose is animated in
// its shader: `lean` is how far the running pose carries the head forward and down (model units, off stills).
const HEAD = { y: Number(process.env.J4_HEAD_Y ?? 0.98), r: Number(process.env.J4_HEAD_R ?? 0.2), grow: 3, up: 1.157, lean: [0.07, 0.03] };
const SIGN = { cross: [92, 106], head: HEAD, camY: A[1] };
const START = 3 + (SPEED * FRAMES) / 60;
const table = ringTable("j4", at(START), at(3), at(-300), { frames: FRAMES + 1, fov: 68 });
table.forEach((c, f) => { if (f >= SIGN.cross[0]) c.near = 0.02; });

const shot = koreaFlight({
  id: "j4",
  frames: FRAMES,
  table,
  // The real flock lifts when the walker comes within 3 m: the hidden avatar is put inside that radius (far side,
  // out of reach of the "Scatter" prop so no prompt opens) so the birds climb through lens height as we pass.
  tick: new Function("t", "f", "fps", "k", `const C = ${JSON.stringify({ ...SIGN, d })};
    const S = __qa.scene, F = t * 60;
    if (!k.state.set) {
      k.state.set = true;
      const before = S.onBeforeRender;
      S.onBeforeRender = function (...a) { before.apply(this, a); const w = k.state.walk, p = S.getObjectByName("village-player"); if (w && p) { p.position.set(w[0], w[3], w[1]); p.scale.setScalar(w[4]); p.rotation.set(0, w[2], 0); p.updateMatrixWorld(true); } };
    }
    if (t >= 0.2 && !k.state.sent) { k.state.sent = true; __film.teleport(-13.6, -8.9); }
    const u = (F - C.cross[0]) / (C.cross[1] - C.cross[0]);
    k.showAvatar = u >= 0;
    if (u >= 0) {
      // Left to right across the lens and in toward it; from u = 1 the head sits on the lens axis, 3 cm off the glass.
      const c = k.cam(t).pos, e = Math.min(1, u), s = 1 - (1 - e) * (1 - e), g = 1 + (C.head.grow - 1) * s, lat = -1.7 * (1 - s) - C.head.lean[0] * g * s, g0 = 1 + (C.head.grow - 1) * s, ahead = 1.3 + (C.head.r * g + 0.03 - 1.3) * s, r = [C.d[1], -C.d[0]];
      k.state.walk = [c[0] - C.d[0] * ahead + r[0] * lat, c[2] - C.d[1] * ahead + r[1] * lat, Math.atan2(r[0], r[1]), C.camY - C.head.y - C.head.up * (g - 1) + C.head.lean[1] * g * s, g];
    } else k.state.walk = null;
  `),
});
shot.preroll = 1000; // resumed renders replay the whole shot so the walker's pose matches a straight-through render
export default shot;
