// s7: Golf, The Foothills, hole 1 tee. The game's own "sensible" bot plays the drive through the real meter presses;
// the shot starts on the turf behind the teed ball, and at the strike the camera leaves with the ball up its own arc.
// Golden-hour light is the course's own tee-sheet option (17.6). The aim preview dots and rings (gameplay UI) are hidden.
import { enterScene } from "./_sports.mjs";
export default {
  id: "s7",
  frames: +process.env.FILM_FRAMES || 112,
  preroll: 0,
  setup: (page) => enterScene(page, { scene: "golf", gameId: "golf" }),
  pageSetup: async () => {
    const q = __qa.games.golf, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    q.act("start", { course: "stanford", mode: "practice", hole: 0 });
    await tick(300);
    __qa.daylightClock.heldBy = "golf";
    __qa.daylightClock.hour = 17.5;
    __film.run(60, 1000 / 60); await tick(300);
    // The bot skips the opening flyover itself, addresses the ball and swings. QA state follows React, so yield every
    // frame or the downswing is missed.
    const G = (await import("/src/game/scenes/golf/store.ts")).useGolf, mp = () => G.getState().meter.phase;
    let n = 0, tries = 0;
    for (; tries < 5; tries++) {
      if (tries) { q.act("start", { course: "stanford", mode: "practice", hole: 0 }); await tick(300); __film.run(60, 1000 / 60); await tick(300); }
      q.act("auto", "sensible");
      n = 0;
      while (mp() !== "up" && n++ < 900) { __film.run(1, 1000 / 60); await tick(16); }
      while (mp() === "up" && n++ < 1800) { __film.run(1, 1000 / 60); await tick(16); }
      // Under load the bot's first press can land late and the meter runs out; that swing is not the one to film.
      if (mp() === "down") break;
      console.log("[film] s7 retry", mp());
    }
    if (mp() !== "down") throw new Error("s7: missed the downswing: " + mp());
    // Looked up after the swing is under way: a retried start remounts the ball and its trail.
    let trail = null;
    __qa.scene.traverse((o) => { if (o.isInstancedMesh && o.material.color?.getHexString() === "fff6d8") trail = o; });
    const ball = trail.parent.children.find((o) => o.isMesh && !o.isInstancedMesh && o.material.color?.getHexString() === "f8f8f4");
    trail.parent.children.forEach((o) => { if (o.isInstancedMesh && o !== trail) o.visible = false; });
    // The game sizes the ball and its trail by distance from its own camera so they never vanish; measure from ours.
    const B = (await import("/src/game/scenes/golf/GolfBall.tsx")).ballView;
    ["camX", "camY", "camZ"].forEach((key, i) => Object.defineProperty(B, key, { get: () => __film.cam?.pos[i] ?? 0, set() {} }));
    const { meterValue } = await import("/src/game/core/golf/shot.ts");
    // The take starts a fixed way into the downswing, so the club head meets the ball on frame 8 whatever the page load did.
    for (let i = 0; i < 400 && meterValue(G.getState().meter, performance.now()) > +(window.__s7m ?? 0.145); i++) { __film.run(1, 1000 / 60); await tick(4); }
    // Dusk, like the other sports: same hour as its neighbours (17.5).
    console.log("[film] s7 dusk " + JSON.stringify(await __fix.golfDusk(17.5, 0.62)));
    // Film-only: dimples on the ball (a dot bump map), so it reads as a golf ball when it fills the lens.
    { const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 2048, 1024);
      // About 340 dimples at real scale: 15 rows of latitude, each with a count proportional to its circumference.
      for (let j = 0; j < 15; j++) { const lat = ((j + 0.5) / 15 - 0.5) * Math.PI, n = Math.max(3, Math.round(36 * Math.cos(lat))), y = (j + 0.5) / 15 * 1024, rx = 15 / Math.cos(lat);
        for (let i = 0; i < n; i++) for (const w of [-2048, 0, 2048]) { const cx = ((i + (j % 2) / 2) / n) * 2048 + w; const g = x.createRadialGradient(cx, y - 5, 2, cx, y, 17); g.addColorStop(0, "#a9a9a9"); g.addColorStop(0.75, "#d2d2d2"); g.addColorStop(1, "#ffffff"); x.fillStyle = g; x.beginPath(); x.ellipse(cx, y, rx, 15, 0, 0, 7); x.fill(); } }
      const T3 = await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js")); const tex = new T3.CanvasTexture(c); tex.anisotropy = 8;
      tex.colorSpace = T3.SRGBColorSpace; ball.geometry.computeBoundingSphere();
      const W = Math.abs(ball.geometry.boundingSphere.radius * 1.3 * ball.getWorldScale(new T3.Vector3()).x);
      // Drawn in the scene at the ball's place, over the game's own ball (which becomes a 6-sided blob in flight).
      const skin = new T3.Mesh(new T3.SphereGeometry(W, 40, 28), new T3.MeshBasicMaterial({ map: tex, color: "#b9b0ae", fog: false, depthTest: true }));
      skin.renderOrder = 999; skin.frustumCulled = false; __qa.scene.add(skin);
      __fix.pre(() => { ball.getWorldPosition(skin.position); const hide = !!window.__s7?.hide; ball.visible = false; for (const m of window.__s7?.twins ?? []) m.visible = false; skin.visible = !hide; skin.rotation.x = -6 * (window.__s7?.tt ?? 0); }); // backspin from the film time (sub-frames blur it)
      ball.material.visible = false; window.__s7R = W; window.__s7skin = skin; }
    // The take opens at the top of the drive's arc (the football hands over there, against the sky): the swing and the
    // climb are played before the first frame.
    { let py = B.y, up = 0, i = 0; for (; i < +(window.__s7pre ?? 181); i++) { __film.run(1, 1000 / 60); if (i % 8 === 0) await tick(4); if (q.state().phase === "flight") { if (B.y > py + 1e-4) up = 1; else if (up && B.y < py) break; } py = B.y; } console.log("[film] s7 apex after " + i + " steps y " + B.y.toFixed(1) + " " + q.state().phase); }
    // Film-only: the football that ends the stadium take, flown here for the take's first 12 frames against the course's
    // own sky and clouds, so that at the swap (take frame 12, the top of the arc) only the ball changes.
    await __fx.T3(); const fb = __fx.football([0.13, 0.24, 0.135], __s7R / 0.135), fg = new (__fx.st3().Group)(), fy = new (__fx.st3().Group)(); fg.add(fb); fy.add(fg); fy.rotation.y = Math.atan2(1.2, 8.7); __qa.scene.add(fy); fb.material.fog = false; fb.material.emissive = new (__fx.st3().Color)(0xffffff); fb.material.emissiveMap = fb.material.map; fb.material.emissiveIntensity = 0.5; /* lit as the stadium lit it: leather and laces read against the dusk sky */
    window.__s7 = { q, ball, B, trail, G, meterValue, V: ball.position.constructor, t0: -9, fy, fg };
    console.log("[film] s7 ready", tries, n, !!ball, JSON.stringify(q.state().meter), q.state().club);
  },
  frame: (t, f, fps) => {
    const s = __s7, T = 112 / 60, B = s.B; s.tt = t;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    const ph = s.q.state().phase, p = [B.x, B.y, B.z];
    if (ph !== s.ph) { s.ph = ph; console.log("[film] s7", f, ph, p.map((v) => +v.toFixed(1))); }
    // The camera flies inside the game's tracer; its newest dot would sit on the lens.
    s.trail.material.visible = false;
    s.tee ??= p;
    // Fixed view axis down the fairway. On the turf behind the teed ball for the strike; then the camera takes the
    // ball's own arc, closing in behind it.
    // View down the fairway. It opens tipped up 30 degrees (the ball alone against the sky, as the football left it) and
    // tips down, one way, at a constant rate over the first 26 frames to the fairway and the flag as the ball comes down.
    const PT = +(window.__s7pt ?? 0.75) + 0.015 * Math.max(0, 12 - t * fps) + (-0.1 - +(window.__s7pt ?? 0.75)) * Math.min(1, Math.max(0, t * fps - 12) / 26), H = __fx.norm([-1.2, 0, -8.7]), D = [H[0] * Math.cos(PT), Math.sin(PT), H[2] * Math.cos(PT)];
    const pos = __fx.add(__fx.soft("s7p", p, t, 0.04), [0.06, 0.12, 0.5]);
    __fx.reg(p, 0.045, [-1.2, 0, -8.7]);
    __fix.look(s.tee, [0.3, 0.5, 1.7], 42);
    // The club head reaches the ball two frames before the game launches it. The teed ball is not drawn on those
    // frames after the first contact frame, so it is gone from the tee once it has been hit.
    const m = s.G.getState().meter, done = ph === "address" && m.phase === "down" && s.meterValue(m, performance.now()) <= 0.045;
    s.hide = done; // applied just before the draw: the game re-shows its ball every frame

    // The game draws a second ball mesh at the tee and flies it as a second, undimpled ball: not drawn, the dimpled one is the ball.
    s.twins = []; __qa.scene.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m !== s.ball && m !== __s7skin && m.geometry.type === "SphereGeometry" && m.material.color?.getHexString() === "f8f8f4") s.twins.push(m); });
    const br = __s7R, bp = s.ball.getWorldPosition(new s.V()).toArray();
    if (f < 16) console.log("[film] s7m " + f + " " + ph + " " + m.phase + " " + s.meterValue(m, performance.now()).toFixed(3) + " vis " + s.ball.visible);
    // In: the ball sits at the football's spot and size on frame 0, and the lens stays on the turf just behind it,
    // backing off a little at a constant rate, until the club head has come through it (frame 6); only then does it let go.
    const fo = Math.round(t * fps), o = () => { s.ball.getWorldPosition(__s7skin.position); __s7skin.updateMatrixWorld(true); return { p: __s7skin.position.toArray(), r: br }; };
    // The lens rides the ball for the whole take, on the one fixed axis: the ball is at the football's spot and size on
    // frame 0, the lens is back behind the tee by frame 3 (golfer and club in frame for the strike), then it closes on
    // the ball in flight at a constant zoom rate until the ball fills the lens on the last frame.
    const KEY = [[0, 0.135], [10, 0.135], [55, 0.75]], ff = Math.max(0, t * fps - 12);
    // Frames 0-11: the football (same spot, size and tumble as the stadium take's frame 44 on); from 12 the golf ball.
    if (!s.fbh) { s.fbh = 1; __fix.pre(() => { const pre = (s.tt ?? 0) * 30 < 12; s.fy.visible = pre; if (pre) __s7skin.visible = false; s.fy.position.copy(__s7skin.position); s.fy.scale.setScalar(1.25 * 0.976 ** ((s.tt ?? 0) * 30)); /* still shrinking at the stadium take's rate, down to the golf ball's size on the swap */ s.fg.rotation.set(Math.PI / 2 + 9 * ((s.tt ?? 0) + (44 - 20) / 30), 10.5 * ((s.tt ?? 0) + 1), 0); }); }
    if (f < 30) console.log("[film] s7y " + f + " " + B.y.toFixed(2));
    let sz = KEY[KEY.length - 1][1];
    for (let i = 0; i + 1 < KEY.length; i++) if (ff < KEY[i + 1][0]) { const u = Math.max(0, (ff - KEY[i][0]) / (KEY[i + 1][0] - KEY[i][0])); sz = KEY[i][1] * (KEY[i + 1][1] / KEY[i][1]) ** u; break; }
    __fx.join(() => ({ ...o(), r: br * 0.7 / sz }), null, t, 1e9, 0.4, 0.45, 1e9);
    __fx.set({ pos, target: __fx.add(pos, __fx.mul(D, 10)), fov: 55, near: 0.05 });
  },
};
