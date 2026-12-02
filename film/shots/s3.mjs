// s3: Rowing. Water level alongside the leading eight down the back straight, travelling with it left to right.
// The race is the game's own Grand Prix, the player's boat steered by the game's "line" bot.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s3",
  frames: 111,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "rowing", gameId: "rowing" }),
  pageSetup: async () => {
    const R = await import("/src/game/scenes/Rowing.tsx"), C = await import("/src/game/core/rowCourse.ts");
    const q = __qa.games.rowing, realNow = Date.now;
    Date.now = () => 20261201; // fixed race seed
    q.act("start", { mode: "gp", cup: "novice" });
    Date.now = realNow;
    const tick = () => new Promise((r) => setTimeout(r, 30));
    await tick();
    q.act("auto", "line");
    q.act("speed", 8);
    // The race start follows React state: keep yielding until the crews are actually off the line.
    for (let i = 0; i < 400 && (i < 8 || R.race.boats[0].s < 2); i++) { __film.run(5); await tick(); }
    q.act("speed", 1);
    let n = 0;
    while (R.race.boats[0].s < 203 && n++ < 3000) __film.run(1, 1000 / 60);
    if (R.race.boats[0].s < 203) throw new Error("s3: race did not reach the back straight");
    // The bobbing "next buoy" arrow is a 3D game marker (UI): shrink it away.
    __qa.scene.traverse((o) => { if (o.type === "Group" && o.children.length === 3 && o.children.every((c) => c.material?.color?.getHexString?.() === "ffd97a") && o.position.y > 2 && o.position.y < 3.2) o.scale.setScalar(0); });
    const p = { x: 0, y: 0 };
    window.__s3 = { at: (i) => { const b = R.race.boats[i]; C.toPlan(R.race.course, b.s, b.d, p); return [p.x, -p.y]; } };
    // Follow whichever crew leads, so no boat sits between the lens and the pack.
    __s3.lead = R.race.boats.reduce((m, b, i, all) => (b.s > all[m].s ? i : m), 0);
    console.log("[film] s3 ready", JSON.stringify(R.race.boats.map((b) => [+b.s.toFixed(1), +b.d.toFixed(1)])), n);
  },
  frame: (t, f) => {
    if (!__s3.warm) { __s3.warm = 1; __film.run(1, 0.01); }
    // Back straight runs toward -x at z = -107. The camera skims the water beside the shell, looking across it, so the
    // crew travels left to right; it slides from the stern pair up to the bow, then whips right off the bow ball.
    const [bx, bz] = __s3.at(__s3.lead), T = 111 / 60, e = __fx.smooth(t / (T - 0.2));
    const x = bx + 5.5 - 6.8 * e;
    __film.cam = __fx.whip({ pos: [x, 0.42 + 0.1 * e, bz - 2.7 + 0.6 * e], target: [x - 1.6, 0.75, bz], fov: 52, near: 0.1 }, t, T, 0.25, 110);
  },
};
