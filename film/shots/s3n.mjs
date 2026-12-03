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
    if (!__s3.warm) { __s3.warm = 1; __film.run(+(window.__s3warm ?? 120), 1000 / 60); __film.run(1, 0.01); }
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
    // Film-only: the shells' wake streaks (pale 0.11 x 2 m planes on the water) and the game's racing-line arrows and chevrons painted on the water read as white shards from a lens this low: hidden.
    if (!__s3.wk) { __s3.wk = []; __qa.scene.traverse((o) => { if (o.isGroup && o.children.length === 8 && o.children.every((c) => c.geometry?.parameters?.width === 0.11 && c.geometry?.parameters?.height === 2)) __s3.wk.push(o);  if (o.isMesh && ["bfe9ff", "d8fff0", "f7e6b9"].includes(o.material?.color?.getHexString?.())) __s3.wk.push(o); }); console.log("[film] s3 wakes " + __s3.wk.length); __fix.pre(() => __s3.wk.forEach((o) => { o.visible = false; })); }
    const fo = t * fps, END = (+__frames || 166) / 2 - 1; // fo: sub-frame time in frames
    const [bx, bz] = __s3.at(__s3.lead), D = __fx.norm([0.2, 0, 0.98]);
    const inn = Math.max(0, 12 - fo) / 12;
    // Water surface is y = -0.1. The lens starts 0.6 m below it, rises through it at a constant rate, and at the end sinks back the same way.
    const yy = Math.min(0.4, -0.7 + 1.1 * fo / 9), under = window.__mode === "under";
    const pos = [bx + 1.6 - 0.04 * fo, under ? Math.min(yy, -0.22) : Math.max(yy, 0.02), bz - 1.7 - 1.4 * inn * inn];
    console.log("[film] s3by " + f + " " + yy.toFixed(2) + " " + JSON.stringify(__fix.rowLog()));
    __fx.reg([bx, 0.3, bz], 0.9, [-1, 0, 0]);
    // OUT: the lens closes on the nearest oar blade and ends with it centred (the skate take opens on its deck at the same spot and size).
    const bl = () => { const q = __fix.blade(bx + 1.6 - 0.04 * END, bz - 1.7); return { p: [q[0], Math.max(q[1], +(window.__s3y ?? 0.02)), q[2]], r: +(window.__s3r ?? 0.14) }; }; // the lens stays above the water
    __fx.join(null, bl, t, END / fps, 0.4, 0.5);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 52, near: 0.05 });
  },
};
