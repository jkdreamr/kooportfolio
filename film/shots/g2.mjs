// g2 (56 f, 2 beats) RING CHAIN PROOF, rough: out through the keyhole of the Home kitchen door. Starts with the
// keyhole's black filling the lens (matching g1's black stone) and pulls straight back along one bearing, the keyhole
// held at the frame centre, the view width growing at a constant rate (0.03 m to 8 m), morning light. The keyhole is
// the film-only plate from _fixes.mjs; its position is read in the page, so this camera is not run through check().
import { enter, hideAvatarNear, knobCam } from "./_reveal.mjs";
const TABLE = [knobCam(0.006, 0.26, [-10.4255, 1.56, -7.74])];
export default {
  id: "g2", frames: 56, setup: enter("home", null, TABLE, 7), pageSetup: hideAvatarNear,
  frame: function (t) {
    const h = window.__knobFix[4].position, tg = [h.x, h.y, h.z + 0.004], az = 0.58, el = 0.26;
    const w = 0.03 * Math.pow(8 / 0.03, Math.min(1.2, (t * 60) / 55));
    const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    let d = w / 1.121, fov = 35;
    if (d < 0.3) { fov = (Math.atan((w / 0.6) * (9 / 16)) * 360) / Math.PI; d = 0.3; }
    __film.cam = { pos: tg.map((v, i) => v + dir[i] * d), target: tg, fov, roll: 0 };
  },
};
