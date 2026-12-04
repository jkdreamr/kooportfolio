// g8: Golf, the putt into the hole (28 frames at 30 fps), joined out of the drive by the ball and into the basketball
// by the dark of the cup. The game's own "sensible" bot plays The Foothills until it has a putt that drops; the take
// is the end of that putt. Frame 0: the ball sits at the frame centre at the size the driven ball has on the last
// frame of s7 (same dimpled ball, same dusk dim). The lens looks down the putt line, pitched 40 degrees down, and
// never turns; it rides low over the green just behind the ball (the ball held centred) to the hole, the ball drops, and the lens goes over the lip and down into the cup until the cup's dark fills the frame.
// Film-only, at the real hole's place on the real green (the engine's hole is a flat dark disc inside a 6 cm wide
// white ring, which reads as a painted target): the disc and ring are not drawn; in their place is a cup with depth
// (an open cylinder, radius = the engine's disc, 0.073; earth wall, lit side and dark side, darkening to a black
// bottom), a 6 mm white liner rim, and short grass blades round the lip in the green's colour. The ball falls into it
// under gravity once the game has holed it. Also film-only: the dimpled ball skin (as s7), the putting-line dots
// (gameplay UI) are not drawn, and the flagstick is out (in the engine it stands in the centre of the cup, on the
// lens's way down).
import { enterScene } from "./_sports.mjs";
export default {
  id: "g8",
  frames: +process.env.FILM_FRAMES || 56,
  preroll: 0,
  // FILM_G8_REPLAY=film/shots/g8_approved.json: the bot holes a different putt every run, so the approved take cannot be
  // rendered again by playing the game. With this set, the take is still the real course, hole and cup after a real
  // holed putt, but the putt line, the ball's roll and drop, and the camera are the approved take's own, read back from
  // the camera it logged on every sub-frame (16 per frame). Used for the 4K master only.
  setup: async (page) => { await enterScene(page, { scene: "golf", gameId: "golf" }); if (process.env.FILM_G8_REPLAY) { const rp = JSON.parse((await import("node:fs")).readFileSync(process.env.FILM_G8_REPLAY, "utf8")); await page.evaluate((r) => { window.__g8rp = r; }, rp); } },
  pageSetup: async () => {
    const q = __qa.games.golf, tick = (ms = 16) => new Promise((r) => setTimeout(r, ms));
    const G = (await import("/src/game/scenes/golf/store.ts")).useGolf;
    // Replay: the approved take drew pin 1 of 3 (the round picks one from the clock).
    const start = async () => { q.act("start", { course: "stanford", mode: "practice", hole: 0, ...(window.__g8rp ? { pin: 1 } : {}) }); await tick(300); __film.run(60, 1000 / 60); await tick(300); q.act("auto", "sensible"); };
    await start();
    let n = 0, res = null, from = null;
    for (; n < 9000; n++) {
      const r = G.getState().round;
      if (!r || r.phase === "done") { await start(); continue; }
      if (n % 300 === 0) console.log("[film] g8 search " + n + " " + r.phase + " " + r.players[r.turn]?.lie?.surface);
      const pl = r.players[r.turn], green = pl?.lie?.surface === "green";
      q.act("speed", r.phase === "address" && green ? 1 : r.phase === "flight" && r.last?.record.input.club === "P" ? 1 : 8);
      if (r.phase === "flight" && r.last?.record.input.club === "P" && r.last.result.outcome === "holed" && r.last.result.duration > 0.8) { res = r.last.result; from = r.last.record.from; break; }
      __film.run(1, 1000 / 60); await tick();
    }
    if (!res) throw new Error("g8: no holed putt in " + n + " steps");
    // Start the take 0.6 s before the ball drops.
    let k = 0;
    for (; k < Math.round((res.duration - 0.6) * 60); k++) { __film.run(1, 1000 / 60); if (k % 4 === 0) await tick(); }
    let ring = null, disc = null, trail = null, turf = null;
    __qa.scene.traverse((o) => {
      if (o.isMesh && o.geometry?.type === "RingGeometry" && Math.abs(o.geometry.parameters.outerRadius - 0.16) < 1e-3) ring = o;
      if (o.isMesh && o.geometry?.type === "CircleGeometry" && Math.abs(o.geometry.parameters.radius - 0.073) < 1e-4) disc = o;
      if (o.isInstancedMesh && o.material.color?.getHexString() === "fff6d8") trail = o;
    });
    if (!ring || !disc || !trail) throw new Error("g8: cup ring, disc or ball group not found");
    const T3 = await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js"));
    const V = T3.Vector3, pin = ring.getWorldPosition(new V()).toArray(); pin[1] -= 0.008; // the green's height at the hole
    const ball = trail.parent.children.find((o) => o.isMesh && !o.isInstancedMesh && o.material.color?.getHexString() === "f8f8f4");
    const hidden = [ring, disc];
    trail.parent.children.forEach((o) => { if (o.isInstancedMesh || (o.isMesh && o.geometry?.type === "CylinderGeometry" && o.parent !== trail.parent && false) || (o.isMesh && o.geometry?.type === "CircleGeometry" && o.material.transparent)) hidden.push(o); });
    // The game sizes the ball by distance from its own camera; measure from ours.
    const B = (await import("/src/game/scenes/golf/GolfBall.tsx")).ballView;
    ["camX", "camY", "camZ"].forEach((key, i) => Object.defineProperty(B, key, { get: () => __film.cam?.pos?.[i] ?? 0, set() {} }));
    console.log("[film] g8 dusk " + JSON.stringify(await __fix.golfDusk(17.5, 0.62)));
    trail.parent.children.forEach((o) => { if (o.type === "Group") o.children.forEach((c) => { if (c.geometry?.type === "CylinderGeometry") hidden.push(c); }); });
    const RP = window.__g8rp ?? null;
    const h = RP ? __fx.norm([RP.cam[0][1][0] - RP.cam[0][0][0], 0, RP.cam[0][1][2] - RP.cam[0][0][2]]) : __fx.norm([pin[0] - from.x, 0, pin[2] - from.z]);
    // The cup: mouth, shaded wall and bottom, thin liner, grass at the lip.
    const EARTH = (window.__g8earth ?? [0.075, 0.008, 0.006]);
    const R = 0.073, DEPTH = +(window.__g8depth ?? 1.6), grp = new T3.Group(); grp.position.set(pin[0], pin[1] + 0.004, pin[2]);
    const punch = new T3.Mesh(new T3.CircleGeometry(R, 40).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ color: new T3.Color(...EARTH), fog: false, toneMapped: false }));
    punch.renderOrder = 10;
    const sun = [h[2] * 0.9 + h[0] * 0.45, -h[0] * 0.9 + h[2] * 0.45]; // the wall facing the low sun is the lit side
    const wg = new T3.CylinderGeometry(R, R, DEPTH, 40, 48, true).translate(0, -DEPTH / 2, 0), wp = wg.getAttribute("position"), wc = new Float32Array(wp.count * 3);
    for (let i = 0; i < wp.count; i++) {
      const d = -wp.getY(i) / 0.22, lit = 0.55 + 0.45 * Math.max(0, -(wp.getX(i) * sun[0] + wp.getZ(i) * sun[1]) / (R * Math.hypot(...sun)));
      const a = Math.atan2(wp.getZ(i), wp.getX(i)), yy = -wp.getY(i), soil = 0.5 + 0.5 * Math.sin(a * 7 + Math.sin(yy * 23) * 1.3) * Math.sin(yy * 61 + a * 3); // strata and roots in the earth below the liner: something to see streak past as the lens falls
      const k = lit * Math.max(0, 1 - d / 0.7) ** 1.6 + (d > 0.5 ? +(window.__g8soil ?? 2.6) * soil * Math.min(1, (d - 0.5) / 1.5) : 0); wc.set([0.085 * k + EARTH[0], 0.06 * k + EARTH[1], 0.04 * k + EARTH[2]], i * 3); // dark earth at the bottom (the stage grade lifts blue in the shadows, so it is red-brown before the grade)
    }
    wg.setAttribute("color", new T3.BufferAttribute(wc, 3));
    const wall = new T3.Mesh(wg, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide, fog: false, toneMapped: false })); wall.renderOrder = 11;
    const floor = new T3.Mesh(new T3.CircleGeometry(R, 40).rotateX(-Math.PI / 2).translate(0, -DEPTH, 0), new T3.MeshBasicMaterial({ color: new T3.Color(...EARTH), fog: false, toneMapped: false })); floor.renderOrder = 11;
    const liner = new T3.Mesh(new T3.RingGeometry(R, R + 0.006, 48).rotateX(-Math.PI / 2).translate(0, 0.002, 0), new T3.MeshBasicMaterial({ color: "#8d8a84", fog: false, toneMapped: false })); liner.renderOrder = 11;
    const blades = new T3.InstancedMesh(new T3.ConeGeometry(0.0035, 0.016, 3).translate(0, 0.008, 0), new T3.MeshBasicMaterial({ color: "#3d4a1c", fog: false, toneMapped: false }), 90); blades.renderOrder = 11;
    const m4 = new T3.Matrix4(), q4 = new T3.Quaternion(), e = new T3.Euler(), rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2 + rnd(i) * 0.05, r = R + 0.011 + rnd(i + 200) * 0.012; e.set((rnd(i + 400) - 0.5) * 0.9, a, (rnd(i + 600) - 0.5) * 0.9); m4.compose(new V(Math.cos(a) * r, 0, Math.sin(a) * r), q4.setFromEuler(e), new V(1, 0.6 + rnd(i + 800), 1)); blades.setMatrixAt(i, m4); }
    // The flagstick stands in the cup (the game's own stick is redrawn in this pass so the cup does not paint over it; its flag is kept), with its shadow on the green away from the low sun.
    const stickM = new T3.MeshBasicMaterial({ color: "#8f8c85", fog: false, toneMapped: false });
    const stick = new T3.Mesh(new T3.CylinderGeometry(0.008, 0.008, 2.16 + DEPTH, 8).translate(0, (2.16 - DEPTH) / 2, 0), stickM);
    const sd = __fx.norm([-h[2] * 0.9 - h[0] * 0.45, 0, h[0] * 0.9 - h[2] * 0.45]), sn = [-sd[2] * 0.008, 0, sd[0] * 0.008], sg = new T3.BufferGeometry();
    sg.setAttribute("position", new T3.Float32BufferAttribute([sn[0], 0.003, sn[2], -sn[0], 0.003, -sn[2], sd[0] * 3 - sn[0], 0.003, sd[2] * 3 - sn[2], sd[0] * 3 + sn[0], 0.003, sd[2] * 3 + sn[2]], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
    const shadow = new T3.Mesh(sg, new T3.MeshBasicMaterial({ color: "#000000", opacity: 0.4, side: T3.DoubleSide, fog: false, toneMapped: false }));
    // What is below the green shows only through the mouth of the cup.
    const clip = (m) => { m.onBeforeCompile = (sh) => {
      sh.uniforms.uPin = { value: new V(pin[0], pin[1] + 0.004, pin[2]) };
      sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vWP;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying vec3 vWP;\nuniform vec3 uPin;\nvoid main() {\n if (vWP.y < uPin.y && cameraPosition.y > uPin.y) { vec3 d = vWP - cameraPosition; vec3 x = cameraPosition + d * ((uPin.y - cameraPosition.y) / d.y); if (length(x.xz - uPin.xz) > " + R.toFixed(4) + ") discard; }");
    }; };
    // Drawn in the last pass in a fixed order with no depth test: mouth, bottom, wall, liner, blades (then the ball).
    [punch, floor, wall, shadow, liner, blades, stick].forEach((m, i) => { m.material.transparent = true; m.material.depthTest = false; m.material.depthWrite = false; m.renderOrder = 1010 + i; });
    [floor, wall, stick].forEach((m) => clip(m.material));
    grp.add(punch, wall, floor, shadow, liner, blades, stick); __qa.scene.add(grp);
    console.log("[film] g8 depth " + JSON.stringify({ rev: !!__qa.gl?.capabilities?.reversedDepthBuffer, stencil: __qa.gl?.getContextAttributes?.().stencil }));
    // The dimpled ball (as in s7), drawn at the game ball's place while it rolls; once holed it falls into the cup.
    // The same film-only dimple map as the drive (s7): about 340 dimples at real scale, white.
    const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 2048, 1024);
      // About 340 dimples at real scale: 15 rows of latitude, each with a count proportional to its circumference.
      for (let j = 0; j < 15; j++) { const lat = ((j + 0.5) / 15 - 0.5) * Math.PI, n = Math.max(3, Math.round(36 * Math.cos(lat))), y = (j + 0.5) / 15 * 1024, rx = 15 / Math.cos(lat);
        for (let i = 0; i < n; i++) for (const w of [-2048, 0, 2048]) { const cx = ((i + (j % 2) / 2) / n) * 2048 + w; const g = x.createRadialGradient(cx, y - 5, 2, cx, y, 17); g.addColorStop(0, "#c4c4c4"); g.addColorStop(0.75, "#e2e2e2"); g.addColorStop(1, "#ffffff"); x.fillStyle = g; x.beginPath(); x.ellipse(cx, y, rx, 15, 0, 0, 7); x.fill(); } }
    const tex = new T3.CanvasTexture(c); tex.anisotropy = 8; tex.colorSpace = T3.SRGBColorSpace;
    const BR = 0.02135 * 1.3, skin = new T3.Mesh(new T3.SphereGeometry(BR, 40, 28), (await __fx.T3(), __fx.lit({ map: tex, bumpMap: tex, bumpScale: 5, color: "#f1efe9", transparent: true, depthTest: false, depthWrite: false })));
    clip(skin.material); skin.renderOrder = 1020; skin.frustumCulled = false; __qa.scene.add(skin);
    const S = (window.__g8 = { q, B, pin, h, dur: res.duration, k, BR, R, DEPTH, skin, bp: [B.x, B.y + BR, B.z], drop: null, f: 0 });
    __fix.pre(() => {
      for (const o of hidden) o.visible = false; ball.visible = false;
      if (S.lastT === S.tt) { skin.position.set(...S.bp); skin.updateMatrixWorld(true); __film.cam = { ...S.cam, roll: 0 }; return; } // the game may draw more than once per film frame
      const dtf = S.lastT == null ? 1 : Math.max(1e-3, (S.tt - S.lastT) * 30); S.lastT = S.tt; // film frames since the last draw (sub-frames when motion-blurred)
      if (RP) { // the approved take, sub-frame by sub-frame
        const fov = 55, pt = -40 * (Math.PI / 180), d0 = BR / (+(window.__g8frac ?? 0.693) * Math.tan((fov * Math.PI) / 360)), c = Math.cos(pt) * d0;
        const j = Math.round(S.tt * 960), fr = Math.floor(j / 32), i = Math.min(RP.cam.length - 1, fr * RP.sub + Math.min(RP.sub - 1, j - fr * 32)), at = (n) => [RP.cam[n][0][0] + h[0] * c, pin[1] + BR, RP.cam[n][0][2] + h[2] * c];
        if (i <= RP.drop * RP.sub) S.bp = at(i); // rolling: the lens rides a fixed offset behind the ball
        else { const dr = at(RP.drop * RP.sub), tt = S.tt - RP.drop / 30, u = Math.min(1, tt / 0.12), g = 1 - 0.1 * u; S.drop = { t: RP.drop / 30, x: dr[0], z: dr[2] }; S.bp = [pin[0] + (dr[0] - pin[0]) * g, Math.max(pin[1] - DEPTH + BR, pin[1] + BR - 4.9 * tt * tt - 0.6 * tt), pin[2] + (dr[2] - pin[2]) * g]; }
        skin.position.set(...S.bp); S.cam = { pos: RP.cam[i][0], target: RP.cam[i][1], fov, near: 0.004 }; __film.cam = { ...S.cam, roll: 0 }; S.log = [i, 0];
        skin.rotation.x -= (i >= RP.drop * RP.sub ? 0.05 : 0.2) * dtf; skin.updateMatrixWorld(true); return;
      }
      const d = Math.hypot(B.x - pin[0], B.z - pin[2]);
      if (!S.gone && B.visible && d > 0.045) { const nb = [B.x, pin[1] + BR, B.z]; S.bv = S.rolled ? Math.hypot(nb[0] - S.bp[0], nb[2] - S.bp[2]) / dtf : 0.028; S.rolled = 1; S.bp = nb; }
      else if (S.drop == null) { // the game stops drawing its ball short of the hole: it rolls on at the speed it had, to the lip
        S.gone = 1; const dd = Math.hypot(S.bp[0] - pin[0], S.bp[2] - pin[2]), st = Math.min(S.bv * dtf, dd);
        if (dd > 1e-6) S.bp = [S.bp[0] + ((pin[0] - S.bp[0]) / dd) * st, S.bp[1], S.bp[2] + ((pin[2] - S.bp[2]) / dd) * st];
        if (dd - st <= 0.045) S.drop = { t: S.tt, x: S.bp[0], z: S.bp[2] };
      } else { // then falls under gravity, drifting to the middle of the cup, and comes to rest on the bottom
        const tt = S.tt - S.drop.t, u = Math.min(1, tt / 0.12);
        const g = 1 - 0.1 * u; S.bp = [pin[0] + (S.drop.x - pin[0]) * g, Math.max(pin[1] - DEPTH + BR, pin[1] + BR - 4.9 * tt * tt - 0.6 * tt), pin[2] + (S.drop.z - pin[2]) * g];
      }
      skin.position.set(...S.bp); skin.updateMatrixWorld(true);
      // Camera, set here (after the game has moved the ball) so the ball is centred on what is drawn. Fixed view: down
      // the putt line, pitched 40 degrees down. While the ball rolls the lens rides a fixed offset behind it: the ball
      // stays centred, 75% of the frame height across (s7's last frame), and the hole comes to it. When the ball drops
      // the lens carries on forward, slowing at a constant rate, over the lip and down into the cup (parabola), and
      // ends deep in the cup by its far wall.
      const fov = 55, pt = -40 * (Math.PI / 180), Dv = [h[0] * Math.cos(pt), Math.sin(pt), h[2] * Math.cos(pt)];
      const d0 = BR / (+(window.__g8frac ?? 0.693) * Math.tan((fov * Math.PI) / 360)), off = [-Dv[0] * d0, -Dv[1] * d0, -Dv[2] * d0];
      const along = (p) => (p[0] - pin[0]) * h[0] + (p[2] - pin[2]) * h[2]; // signed distance past the hole along the putt line
      let a;
      if (S.drop == null || S.tt <= S.drop.t) { a = along(S.bp) + off[0] * h[0] + off[2] * h[2]; S.v = S.a == null ? 0.028 : (a - S.a) / dtf; S.side = (S.bp[0] - pin[0]) * -h[2] + (S.bp[2] - pin[2]) * h[0]; S.fd = S.tt * 30; S.ad = a; }
      else { const n = 27 - S.fd, i = Math.min(n, S.tt * 30 - S.fd), AE = 0.03, p = Math.max(1, (S.v * n) / (AE - S.ad)); a = S.ad + (AE - S.ad) * (1 - (1 - i / n) ** p); S.side += ((S.side < 0 ? -0.04 : 0.04) - S.side) * (1 - 0.75 ** dtf); }
      S.a = a;
      const y0 = BR + off[1], yE = -(+(window.__g8ye ?? 1.0)), w = S.drop == null || S.tt <= S.drop.t ? 0 : Math.min(1, Math.max(0, ((S.tt * 30 - S.fd) / (27 - S.fd) - 0.2) / 0.8)); // level over the lip and the dropped ball, then down, arriving on the last frame
      const cy = pin[1] + y0 + (yE - y0) * w * w;
      const pos = [pin[0] + h[0] * a - h[2] * S.side, cy, pin[2] + h[2] * a + h[0] * S.side];
      S.cam = { pos, target: [pos[0] + Dv[0] * 10, pos[1] + Dv[1] * 10, pos[2] + Dv[2] * 10], fov, near: 0.004 };
      __film.cam = { ...S.cam, roll: 0 }; S.log = [+a.toFixed(3), +(cy - pin[1]).toFixed(3)];
      skin.rotation.x -= (S.drop ? 0.05 : 0.2) * dtf; skin.updateMatrixWorld(true);
    });
    console.log("[film] g8 ready steps " + n + " putt " + res.duration.toFixed(2) + "s skipped " + k + " pin " + JSON.stringify(pin.map((v) => +v.toFixed(2))) + " hidden " + hidden.length + " hole " + q.state().hole);
  },
  frame: (t, f, fps) => {
    const s = __g8, B = s.B, fo = Math.round(t * fps), N = 27; s.f = fo; s.tt = t;
    if (!s.warm) { s.warm = 1; __film.run(1, 0.01); }
    __fx.set(s.cam ?? { pos: [s.pin[0], s.pin[1] + 1, s.pin[2]], target: s.pin, fov: 55, near: 0.004 });
    console.log("[film] g8 " + fo + " " + s.q.state().phase + " cam " + JSON.stringify(s.log ?? 0) + " ball d " + Math.hypot(B.x - s.pin[0], B.z - s.pin[2]).toFixed(2) + " vis " + B.visible + " drop " + (s.drop ? s.drop.t.toFixed(3) : "-"));
  },
};
