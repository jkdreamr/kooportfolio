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
    if (window.__mode === "under" && !__s3.fog) {
      // FILM_MODE=under: the same camera table kept below the surface, in the pond colour Stanford ends on (fog + background).
      const sc = __qa.scene; let C = null;
      sc.traverse((o) => { if (!C && o.material?.color?.isColor) C = o.material.color.constructor; });
      const col = new C(), bg = new C();
      __s3.fog = sc.fog = { isFogExp2: true, name: "", color: col, density: 1.0 };
      // The world's time-of-day code rewrites the fog colour every frame: set it after that, just before the draw.
      __fix.pre(() => { col.setRGB(...(window.__s3col ?? [47.5, 69, 68]).map((v) => v / 255), "srgb"); bg.copy(col); sc.fog = __s3.fog; sc.background = bg; });
      sc.traverse((o) => { if (o.isMesh && (o.material?.fog === false || o.material?.isShaderMaterial || o.material?.side === 1)) o.visible = false; if (o.material) o.material.needsUpdate = true; });
    }
    const fo = Math.round(t * fps), END = 110;
    const [bx, bz] = __s3.at(__s3.lead), D = __fx.norm([0.2, 0, 0.98]);
    const inn = Math.max(0, 12 - fo) / 12;
    // Water surface is y = -0.1. The lens starts 0.6 m below it, rises through it at a constant rate, and at the end sinks back the same way.
    const yy = Math.min(0.4, -0.7 + 1.1 * fo / 9, -0.7 + 1.1 * (END - fo) / 5), under = window.__mode === "under";
    const pos = [bx + 1.6 - 0.04 * fo, under ? Math.min(yy, -0.22) : Math.max(yy, 0.02), bz - 1.7 - 1.4 * inn * inn];
    console.log("[film] s3by " + fo + " " + yy.toFixed(2) + " " + JSON.stringify(__fix.rowLog()));
    __fx.reg([bx, 0.3, bz], 0.9, [-1, 0, 0]);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 52, near: 0.05 });
  },
};
