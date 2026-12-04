// s3: Rowing. Water level alongside the leading eight down the back straight, travelling with it left to right.
// The race is the game's own Grand Prix, the player's boat steered by the game's "line" bot.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s3",
  frames: +process.env.FILM_FRAMES || 111,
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
    // Determinism pins (4K master). The game starts the race a variable number of real milliseconds after "start", and
    // its 60 Hz step runs off a time remainder that then differs run to run, which moves every catch by a sub-frame.
    // 1. Wait at 1x in 0.25 ms film steps until the race clock first moves (its first live frame is always the clamped 0.1 s).
    // 2. Exactly 40 film frames at 8x, as the approved take had.
    // 3. Find the step boundary (0.25 ms steps until the next step lands), then put the remainder 3.1 ms past it, where the
    //    approved take's steps fall (sub-frames 0 and 6 of every frame).
    q.act("speed", 1); __film.run(1, 200);
    let w = 0; for (; w < 4000 && R.race.t <= -3; w++) { __film.run(1, 0.25); await tick(); }
    console.log("[film] s3 live after " + w + " t " + R.race.t.toFixed(4));
    q.act("speed", 8);
    for (let i = 0; i < 8; i++) { __film.run(5); await tick(); }
    q.act("speed", 1);
    const tA = R.race.t; let a = 0; for (; a < 400 && R.race.t === tA; a++) __film.run(1, 0.25);
    __film.run(1, 3.1);
    console.log("[film] s3 phase t " + tA.toFixed(4) + " -> " + R.race.t.toFixed(4) + " after " + a);
    let n = 0;
    while (R.race.boats[0].s < 199.4 && n++ < 3000) __film.run(1, 1000 / 60);
    if (R.race.boats[0].s < 199.4) throw new Error("s3: race did not reach the back straight");
    // The bobbing "next buoy" arrow is a 3D game marker (UI): shrink it away.
    __qa.scene.traverse((o) => { if (o.type === "Group" && o.children.length === 3 && o.children.every((c) => c.material?.color?.getHexString?.() === "ffd97a") && o.position.y > 2 && o.position.y < 3.2) o.scale.setScalar(0); });
    const p = { x: 0, y: 0 };
    window.__s3 = { at: (i) => { const b = R.race.boats[i]; C.toPlan(R.race.course, b.s, b.d, p); return [p.x, -p.y]; } };
    // Follow whichever crew leads, so no boat sits between the lens and the pack.
    __s3.lead = R.race.boats.reduce((m, b, i, all) => (b.s > all[m].s ? i : m), 0);
    console.log("[film] s3 fix", JSON.stringify(__fix.rowing()));
    await __fix.noSlowMo();
    console.log("[film] s3 ready", JSON.stringify(R.race.boats.map((b) => [+b.s.toFixed(1), +b.d.toFixed(1)])), n);
  },
  frame: (t, f, fps) => {
    if (!__s3.warm) { __s3.warm = 1; __film.run(1, 0.01); }
    // GTA VI 0:19.2: a constant lateral track, already moving on frame 1 and still moving on the last. No ease.
    // Back straight runs toward -x at z = -107. The camera skims the water beside the shell on a fixed view axis across
    // it, so the crew travels left to right; relative to the boat it slides on one straight line from the stern pair
    // up to the bow, closing until a rower fills the lens.
    const [bx, bz] = __s3.at(__s3.lead), T = (+__frames || 111) / 60, e = t / T, D = __fx.norm([-1.6, 0.3, 2.7]);
    const pos = [bx + 5.5 - 6.8 * e, 0.45, bz - 2.7 + 1.5 * e];
    __fx.reg(__fix.blade(bx, bz - 3), 0.9, [-1, 0, 0]);
    __fix.look([bx, 0.3, bz], [2.2, 4.6, -5.4], 58);
    // Ends on the oar blade nearest the lens axis swinging across the lens left to right: over the last 3 frames the
    // lens closes on the blade from its right, so the blade crosses the frame at half a frame width per frame: covering the left
    // half on the frame before the last and all of it on the last (frame 113 of the 30 fps take, the cut into the skate deck).
    const END = +(window.__s3end ?? 113), fo = Math.round(t * fps);
    __fx.join(null, () => { return { p: __fix.blade(pos[0] + D[0] * 3, pos[2] + D[2] * 3), r: 0.08, off: [Math.max(-2.1, 0.3 - 0.6 * (END - fo)), 0.25] }; }, t, (END - 1) / fps, 0.4, 3 / fps);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 52, near: 0.1 });
    console.log("[film] s3by " + fo + " " + __fix.blade(0, 0).map((v) => +v.toFixed(2)).join(","));
    console.log("[film] s3blade " + JSON.stringify(__fix.rowLog()));
  },
};
