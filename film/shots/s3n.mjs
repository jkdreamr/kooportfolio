// s3n: Rowing, the whole shot of the sports sequence (111 frames at 30 fps), one camera table on a fixed level view axis.
// IN: the lens starts under the water of the back straight (Stanford ends under its pond), already travelling forward
// and rising; it breaks the surface right beside the leading eight, then rides with the crew, drifting up the boat,
// and ends as it began: the lens sinks back to the waterline (the dark water covers it; the cut into the dark underside
// of the skate deck). The oars are feathered edge-on on the recovery, so a blade cannot fill a level lens.
import { enterScene } from "./_sports.mjs";
import s3 from "./s3.mjs";
export default {
  id: "s3n",
  frames: +process.env.FILM_FRAMES || 222,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "rowing", gameId: "rowing" }),
  pageSetup: s3.pageSetup,
  frame: (t, f, fps) => {
    if (!__s3.warm) { __s3.warm = 1; __film.run(88, 1000 / 60); __film.run(1, 0.01); }
    const fo = Math.round(t * fps), END = 110;
    const [bx, bz] = __s3.at(__s3.lead), D = __fx.norm([0.2, 0, 0.98]);
    const up = Math.max(0, 8 - fo) / 8 + Math.max(0, fo - (END - 4)) / 4, inn = Math.max(0, 12 - fo) / 12;
    const pos = [bx + 1.6 - 0.04 * fo, 0.4 - (+(window.__s3dip ?? 0.28)) * up * up, bz - 1.7 - 1.4 * inn * inn];
    console.log("[film] s3by " + fo + " " + pos[1].toFixed(2) + " " + JSON.stringify(__fix.rowLog()));
    __fx.reg([bx, 0.3, bz], 0.9, [-1, 0, 0]);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 52, near: 0.05 });
  },
};
