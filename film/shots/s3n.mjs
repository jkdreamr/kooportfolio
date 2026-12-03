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
    // Film-only: water thrown up where each blade takes the catch (the engine draws no splash), and three drops of it
    // that cross the lens on the lead shell's catch.
    if (!__s3.spr && !__s3.sprq) { __s3.sprq = 1; __fix.spray({ color: "#d6ecef", size: 0.13, n: 900, opacity: 0.75, floor: -0.12 }).then((S) => { __s3.spr = S; __fix.pre(() => S.update(__s3.tt)); }); }
    __s3.tt = t;
    if (!__s3.lw) { __s3.lw = 1; __fix.lensWater((((+__frames || 166) / 2) - 8) / fps, () => __s3.tt); } // leaves the water 8 frames before the cut: covers the whole lens on the last 3
    if (__s3.spr && __fix.rowShells) {
      const V = __qa.camera.position.constructor, g = new V(), cam = __film.cam?.pos;
      __fix.rowShells.forEach((sh, si) => sh.oars.forEach((oar, oi) => {
        oar.children[1].getWorldPosition(g); const u = (oar.userData.spr ??= { y: g.y, p: g.toArray() }), vx = (g.x - u.p[0]) / Math.max(1e-4, t - (u.t ?? t - 1)), vz = (g.z - u.p[2]) / Math.max(1e-4, t - (u.t ?? t - 1));
        if (u.y > 0.05 && g.y <= 0.05 && t > 0.05) {
          __s3.spr.emit([g.x, -0.08, g.z], [vx * 0.5, 2.4, vz * 0.5], 40, 3.2, 0.6, t);
          const near = cam && Math.hypot(g.x - cam[0], g.z - cam[2]) < 4.5;
          if (cam) console.log("[film] s3 catch " + f + " shell " + si + " oar " + oi + " d " + Math.hypot(g.x - cam[0], g.z - cam[2]).toFixed(1));
          if (near && !__s3.drops) { __s3.drops = f; const d = __fx.norm([-0.3, 0, 0.95]); for (let i = 0; i < 3; i++) __s3.spr.emit([cam[0] + d[0] * 0.9 + 0.5 - 0.3 * i, 0.05, cam[2] + d[2] * 0.9], [-0.9 + 0.5 * i, 2.4 + 0.3 * i, 1.6], 1, 0.1, 0.9, t + 0.03 * i); console.log("[film] s3 drops " + f); }
        }
        u.y = g.y; u.p = g.toArray(); u.t = t;
      }));
    }
    const fo = t * fps, END = (+__frames || 166) / 2 - 1; // fo: sub-frame time in frames
    const [bx, bz] = __s3.at(__s3.lead), D = __fx.norm([-0.3, 0, 0.95]), X = (k) => +(window.__s3x ?? 3.4) - 0.075 * k, Z = -(window.__s3z ?? 2.6); // the lens gains on the bow: 2.25 m/s faster than the shell, rower after rower
    const inn = Math.max(0, 12 - fo) / 12;
    // Water surface is y = -0.1. The lens starts 0.6 m below it, rises through it at a constant rate, and at the end sinks back the same way.
    const yy = Math.min(0.5, -0.1 + 0.6 * fo / 6), under = window.__mode === "under";
    const pos = [bx + X(fo), under ? Math.min(yy, -0.22) : Math.max(yy, 0.02), bz + Z - 1.4 * inn * inn];
    console.log("[film] s3by " + f + " " + yy.toFixed(2) + " " + JSON.stringify(__fix.rowLog()));
    __fx.reg([bx, 0.3, bz], 0.9, [-1, 0, 0]);
    // OUT: the lens closes on the nearest oar blade and ends with it centred (the skate take opens on its deck at the same spot and size).
    const bl = () => { const q = __fix.blade(bx + X(END) - 0.5, bz + Z + 1.2); return { p: [q[0], Math.max(q[1], +(window.__s3y ?? 0.02)), q[2]], r: +(window.__s3r ?? 0.14) }; }; // the lens stays above the water
    __fx.join(null, bl, t, END / fps, 0.4, 0.5);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 52, near: 0.05 });
  },
};
