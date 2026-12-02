// s8: Gym, crossed at speed to a body wipe. One barbell squat in the power rack, the player's own avatar on the equipment through the gym QA handle
// (start the station, one rep per press). The squat rep is 1.9 s, one bar. The blue location arrow is hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s8",
  frames: +process.env.FILM_FRAMES || 84, // 3 beats; the bar's last beat is two object-lock cuts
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
    // Cross the floor at speed on one straight line along the north row of stations (left to right), looking along the
    // line, straight at the lifter until his body covers the lens. Constant speed, no ease (Forza 0:41.9).
    const T = 84 / 60, A = [-16.5, 1.0, -14.2], B = [-5.25, 1.3, -17.1], D = __fx.norm(__fx.sub(B, A));
    const pos = __fx.mix(A, B, t / T);
    __fix.look([-4.3, 1.05, -17.35], [1.3, 0.3, 0.5], 40);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 58, near: 0.05 });
  },
};
