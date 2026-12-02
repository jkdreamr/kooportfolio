// s8: Gym. One barbell squat in the power rack, the player's own avatar on the equipment through the gym QA handle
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
    const u = Math.min(1.1, t / (112 / 60)), e = u * u * (3 - 2 * u), m = 0.5 * u + 0.5 * e;
    __film.cam = { pos: [-3.0 - 0.5 * m, 0.4 + 0.15 * m, -13.4 - 0.9 * m], target: [-4.6, 1.05, -17.4], fov: 30, near: 0.1 };
  },
};
