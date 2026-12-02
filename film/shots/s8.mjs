// s8: Gym, crossed at speed to a body wipe. One barbell squat in the power rack, the player's own avatar on the equipment through the gym QA handle
// (start the station, one rep per press). The squat rep is 1.9 s, one bar. The blue location arrow is hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s8",
  frames: 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "gym" }),
  pageSetup: async () => {
    const M = await import("/src/game/world/PlayerMarker.tsx");
    M.PLAYER_MARKER_MATERIALS.forEach((m) => { m.visible = false; });
    const tick = (ms = 200) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 100 && !__qa.gym; i++) await tick();
    __qa.gym.start("rack", "squat");
    await tick(); __film.run(30, 1000 / 60); await tick();
    for (let i = 0; i < 2; i++) { __qa.gym.rep(); __film.run(114, 1000 / 60); await tick(30); }
    __film.run(30, 1000 / 60);
    console.log("[film] s8 ready", JSON.stringify(__qa.gym.state()));
  },
  frame: (t, f) => {
    const s = (window.__s8 ??= {});
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    if (t >= 4 / 60 && !s.rep) { s.rep = 1; __qa.gym.rep(); }
    // Cross the floor at speed along the north row of stations (left to right), swinging in until the lifter's body
    // covers the lens.
    const T = 112 / 60, u = t / T, e = Math.pow(u, 1.25), c = __fx.smooth((u - 0.55) / 0.45);
    const pos = [-16.5 + 11.8 * e, 1.0 + 0.2 * c, -14.2 - 2.7 * c];
    __film.cam = { pos, target: __fx.mix([pos[0] + 4, 1.0, -17.6], [-4.6, 1.2, -17.4], __fx.smooth(u / 0.6)), fov: 58, near: 0.05 };
  },
};
