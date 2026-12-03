// Film-only scene corrections (owner: "we can do some edits like that for the video"). Everything here is injected into
// the page at capture time and adjusts the live three.js scene graph after the app's own animation has run and before
// the frame is drawn. Nothing under src/ changes and the app imports none of this.
export function installFix() {
  const fns = [], late = [];
  let wrapped = null;
  const hook = () => {
    const gl = __qa.gl;
    if (wrapped === gl.render) return;
    const inner = gl.render;
    wrapped = gl.render = function (scene, camera) {
      if (camera === __qa.camera) { for (const f of fns) f(); for (const f of late) f(); }
      return inner.call(this, scene, camera);
    };
  };
  const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  window.__fix = {
    sm,
    // Close-up QA camera for the contact checks: look at `subject` from `subject + offset`.
    look(subject, offset, fov = 45) { __fix.cu = { pos: subject.map((v, i) => v + offset[i]), target: subject, fov }; },
    // fn runs every frame after the app's useFrame callbacks, just before the draw.
    pre(fn) { __film.install?.(); hook(); fns.push(fn); },
    late(fn) { __film.install?.(); hook(); late.push(fn); }, // after every pre(): sees the camera the joins have just set
    // Film-only particles (water thrown by an oar blade, grind sparks): ballistic points, positions computed from the
    // sub-frame time so they motion-blur with the rest of the render. Deterministic (seeded), nothing depends on wall time.
    async spray({ color = "#dff1f4", size = 0.05, n = 600, floor = -0.1, additive = false, g = 9.8, opacity = 0.9, depthTest = true } = {}) {
      const T3 = await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js"));
      const geo = new T3.BufferGeometry(), arr = new Float32Array(n * 3).fill(-999); geo.setAttribute("position", new T3.BufferAttribute(arr, 3));
      const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, "#fff"); gr.addColorStop(0.6, "#fff"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      const mat = new T3.PointsMaterial({ color, size, map: new T3.CanvasTexture(c), transparent: true, opacity, depthWrite: false, depthTest, fog: false, sizeAttenuation: true, blending: additive ? T3.AdditiveBlending : T3.NormalBlending });
      const pts = new T3.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 50; __qa.scene.add(pts);
      const P = []; let k = 0, seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
      const S = { count: 0,
        emit(o, v, m, spread, life, t0) { for (let i = 0; i < m; i++) { P[k++ % n] = { o: [...o], v: [v[0] + (rnd() - 0.5) * spread, v[1] + (rnd() - 0.5) * spread, v[2] + (rnd() - 0.5) * spread], t0, life: life * (0.6 + 0.4 * rnd()) }; S.count++; } },
        // Water on the lens: particles kept in lens space. x, y in half-frame-heights (y up; the frame is -1..1 high,
         // -1.78..1.78 wide), z metres ahead; vy and gy in the same units per second. Own seed: the same sheet in two takes.
         lens(m, box, vy, gy, z, t0, life, sd = 777) { let q = sd; const r = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296;
           for (let i = 0; i < m; i++) { P[k++ % n] = { lens: 1, o: [box[0] + (box[1] - box[0]) * r(), box[2] + (box[3] - box[2]) * r(), z * (0.85 + 0.3 * r())], v: [(r() - 0.5) * 0.6, vy * (0.9 + 0.2 * r()), 0], gy, t0, life }; } },
         update(t, cam = __film.cam) { let R, U, D, th;
           if (cam) { D = cam.target.map((v, i) => v - cam.pos[i]); const l = Math.hypot(...D); D = D.map((v) => v / l); const h = Math.hypot(D[0], D[2]) || 1e-9; R = [-D[2] / h, 0, D[0] / h]; U = [R[1] * D[2] - R[2] * D[1], R[2] * D[0] - R[0] * D[2], R[0] * D[1] - R[1] * D[0]]; th = Math.tan((cam.fov * Math.PI) / 360); }
            for (let i = 0; i < n; i++) { const q = P[i], d = q ? t - q.t0 : -1; let y = -999, X = 0, Z = 0;
          if (q && q.lens) { if (cam && d >= 0 && d <= q.life) { const lx = (q.o[0] + q.v[0] * d) * th * q.o[2], ly = (q.o[1] + q.v[1] * d - 0.5 * q.gy * d * d) * th * q.o[2], lz = q.o[2];
               X = cam.pos[0] + R[0] * lx + U[0] * ly + D[0] * lz; y = cam.pos[1] + R[1] * lx + U[1] * ly + D[1] * lz; Z = cam.pos[2] + R[2] * lx + U[2] * ly + D[2] * lz; } }
             else if (q && d >= 0 && d <= q.life) { X = q.o[0] + q.v[0] * d; y = q.o[1] + q.v[1] * d - 0.5 * g * d * d; Z = q.o[2] + q.v[2] * d; if (y < floor) y = -999; }
          arr[i * 3] = X; arr[i * 3 + 1] = y; arr[i * 3 + 2] = Z; } geo.attributes.position.needsUpdate = true; } };
      return S;
    },
    // One constant factor on every light for the whole shot (a later hour of the same evening); nothing drifts within the shot.
    dim(k) { const L = []; __qa.scene.traverse((o) => { if (o.isLight) { o.userData.i0 ??= o.intensity; L.push(o); } }); __fix.pre(() => { for (const o of L) o.intensity = o.userData.i0 * k; }); return L.length; },
    // The games' "juice" slows the simulation at the big moment (ball near the posts, made basket). In a shot that
    // rides the ball this reads as a stutter, so the shared game clock is kept at 1x.
    // Golf: the course's sky dome, sun and self-lit white clouds stay in afternoon light whatever the clock says. The
    // clock is held at the neighbours' hour and the dome, lights and clouds are brought down to that hour's dusk.
    async golfDusk(hour = 17.5, dim = 1) { // dim: one constant factor on the lights, sky, clouds and fog for the whole shot
      const { daylightClock } = await import("/src/game/core/timeOfDay.ts");
      const dusk = [];
      let clouds = 0;
      __qa.scene.traverse((o) => {
        if (o.isLight) dusk.push(() => { o.userData.i0 ??= o.intensity; o.intensity = o.userData.i0 * (o.isDirectionalLight ? 0.75 : 0.5) * dim; o.color.set(o.isDirectionalLight ? "#ff9d6e" : "#b79ad0"); if (o.groundColor) o.groundColor.set("#4a3a4a"); });
        else if (o.isMesh && o.material?.isMeshBasicMaterial && o.material.vertexColors && o.material.fog === false && o.renderOrder === -1) o.material.color.set("#e88f8a").multiplyScalar(dim);
        else if (o.isInstancedMesh && o.material?.emissiveIntensity === 0.85 && o.material.fog === false) { o.material.emissive.set("#c98a96"); o.material.emissiveIntensity = 0.5 * dim; clouds++; }
      });
      __fix.pre(() => { daylightClock.heldBy = "golf"; daylightClock.hour = hour; for (const f of dusk) f(); if (__qa.scene.fog) __qa.scene.fog.color.set("#d9a08f").multiplyScalar(dim); });
      return { lights: dusk.length, clouds };
    },
    // Join 83: the sheet of water the oar throws over the lens at the end of rowing, still running off the lens at the
    // start of skate (the same particles, same clock: t0 is the film time the sheet left the water), and four drops
    // that stay on the glass after it. Film-only; drawn in the render so it carries the take's motion blur.
    async lensWater(t0, clock) {
      const T3 = await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js"));
      const c = document.createElement("canvas"); c.width = 256; c.height = 512; const x = c.getContext("2d"); let q = 99; const r = () => (q = (q * 1664525 + 1013904223) >>> 0) / 4294967296;
      // Dusk lake water, not white: dark teal body with paler aerated streaks, soft-edged; foam only along the ragged leading edge.
      const tmp = document.createElement("canvas"); tmp.width = 256; tmp.height = 512; const y = tmp.getContext("2d");
      for (let i = 0; i < 256; i += 4) { const v = r() * r(), top = 14 + 70 * r() * r(); y.fillStyle = `rgb(${(10 + 50 * v) | 0},${(50 + 70 * v) | 0},${(62 + 72 * v) | 0})`; y.fillRect(i, top, 4, 512 - top); y.fillStyle = "rgba(150,196,204,0.8)"; y.fillRect(i, top, 4, 10 + 30 * r()); }
      for (let i = 0; i < 40; i++) { y.fillStyle = `rgba(170,210,218,${0.15 + 0.25 * r()})`; y.fillRect(256 * r(), 512 * r(), 2 + 3 * r(), 40 + 120 * r()); }
      x.filter = "blur(2.5px)"; x.drawImage(tmp, 0, 0); x.filter = "none";
      const H = 6, W = 4.2, sheet = new T3.Mesh(new T3.PlaneGeometry(W, H), new T3.MeshBasicMaterial({ map: Object.assign(new T3.CanvasTexture(c), { colorSpace: "srgb" }), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      sheet.frustumCulled = false; sheet.renderOrder = 60; __qa.scene.add(sheet);
      const drops = await __fix.spray({ color: "#d6ecef", size: 0.03, n: 8, opacity: 0.85, depthTest: false, floor: -1e9 });
      drops.lens(5, [-1.3, 1.3, -0.5, 0.6], -3.2, 8, 0.3, t0 + 0.15, 0.42, 4242); // left on the glass when the sheet hits it; they run down and off the bottom of the lens
      let last = null;
      __fix.late(() => { const t = clock(), d = t - t0, qc = __qa.camera, wd = qc.getWorldDirection(new qc.position.constructor()), wp = qc.getWorldPosition(new qc.position.constructor());
        const cam = (last = __film.cam ?? last ?? { pos: wp.toArray(), target: [wp.x + wd.x, wp.y + wd.y, wp.z + wd.z], fov: qc.fov }); drops.update(t, cam);
        // Leading edge: thrown up from below the frame, over the top, and back down under gravity (lens units: frame is -1..1 high).
        const top = -1.5 + 27.5 * d - 51.5 * d * d; sheet.visible = !!cam && d >= 0 && top > -1.9; if (!sheet.visible) return;
        let D = cam.target.map((v, i) => v - cam.pos[i]); const l = Math.hypot(...D); D = D.map((v) => v / l); const h = Math.hypot(D[0], D[2]) || 1e-9, R = [-D[2] / h, 0, D[0] / h], U = [R[1] * D[2] - R[2] * D[1], R[2] * D[0] - R[0] * D[2], R[0] * D[1] - R[1] * D[0]];
        const z = 0.3, k = Math.tan(((cam.fov ?? 50) * Math.PI) / 360) * z, y = (top - H / 2) * k;
        sheet.scale.setScalar(k); sheet.position.set(cam.pos[0] + U[0] * y + D[0] * z, cam.pos[1] + U[1] * y + D[1] * z, cam.pos[2] + U[2] * y + D[2] * z); sheet.lookAt(cam.pos[0] + U[0] * y, cam.pos[1] + U[1] * y, cam.pos[2] + U[2] * y); });
    },
    async noSlowMo() {
      const { gameClock } = await import("/src/game/scenes/juice/juice.ts");
      __fix.pre(() => gameClock.reset());
      gameClock.reset();
    },
    // Skate: the rider's soles float 0.1 above the deck, and the body pops 0.25 up the instant the board leaves the
    // ground. Per frame: soles sit on the deck in the ride, the grind and the ollie; in the kickflip the rider lifts
    // off smoothly just far enough to clear the spinning board and comes back down onto it as the spin completes.
    skate(rig) {
      const board = rig.children[0], body = rig.children[1];
      // Half the deck's width: the widest box in the board, its shorter horizontal side.
      let hw = 0.1;
      board.traverse((o) => { const g = o.geometry?.parameters; if (g?.width && g?.depth && g.width * g.depth > 0.05) hw = Math.min(g.width, g.depth) / 2; });
      console.log("[film] skate deck half-width " + hw.toFixed(3));
      __fix.pre(() => {
        // The game turns the board about an axis at ground level, so mid-flip the deck swings 0.4 m below the shoes.
        // Film-only: the board turns about its own deck (H above the ground) instead, and the shoes ride whatever is
        // uppermost: the turning deck's edge (hw * |sin|), and the trucks when it is upside down.
        const th = board.rotation.z, H = 0.2;
        board.position.x = H * Math.sin(th); board.position.y = H * (1 - Math.cos(th));
        body.rotation.z = 0; // the game leans him 7 degrees the instant he is on a rail: a pop
        if (body.position.y > 0.3) body.position.y = 0.4555 + hw * Math.abs(Math.sin(th)) + 0.06 * (1 - Math.cos(th));
      });
    },
    // Basketball: in the gather the game floats the ball in front of the shooter's face while both hands are raised
    // above the head, and the ball passes through the defender's head. Film-only, per frame: the players' joints are
    // solved again from the pose the game just drew (its own skeleton code), and while the ball is held in the gather
    // it is drawn between the two hands; after the release that offset eases out over 0.25 s into the game's flight.
    async basketball(court, now) {
      const { RigBatch } = await import("/src/game/world/character/CharacterRig.tsx");
      const K = await import("/src/game/world/character/skeleton.ts");
      const { courtBallMaterial } = await import("/src/game/scenes/CourtDetails.tsx");
      const V = __qa.camera.position.constructor;
      const seen = [], write = RigBatch.prototype.write;
      RigBatch.prototype.write = function (index, pose, base, look) {
        seen.push({ pose, base: base.clone() });
        if (seen.length > 8) seen.shift();
        return write.call(this, index, pose, base, look);
      };
      const cands = [];
      __qa.scene.traverse((o) => { if (o.isMesh && o.material === courtBallMaterial) for (let g = o.parent, i = 0; g && i < 3; g = g.parent, i++) cands.push([g, g.position.clone()]); });
      __film.run(2, 1000 / 60);
      const ball = cands.map(([g, p0]) => [g, g.position.distanceTo(p0)]).sort((a, b) => b[1] - a[1])[0];
      if (!ball || ball[1] < 1e-4) throw new Error("fix.basketball: live ball not found " + cands.length);
      const joints = K.makeJoints(), a = new V(), b = new V(), off = new V(), grip = new V(0, -0.055, 0);
      const st = { ball: ball[0], gap: 9, rel: null, hands: 0 };
      __fix.pre(() => {
        const g = court(), bl = g.ball, m = st.ball;
        if (bl.phase === "held") {
          const h = bl.holder ? g.r : g.p;
          st.rel = null;
          if (!(h.gatherAt >= 0)) { off.set(0, 0, 0); return; }
          const e = seen.filter((x) => Math.hypot(x.base.elements[12] - h.x, x.base.elements[14] - h.z) < 0.05).pop();
          if (!e) return;
          K.solveJoints(e.pose, e.base, joints);
          a.copy(grip).applyMatrix4(joints.handL); b.copy(grip).applyMatrix4(joints.handR);
          st.hands = a.distanceTo(b);
          a.add(b).multiplyScalar(0.5);
          off.copy(a).sub(m.position);
          m.position.copy(a);
          st.gap = 0;
        } else if (off.lengthSq() > 0) {
          st.rel ??= now();
          const k = 1 - sm(0, 0.25, now() - st.rel);
          m.position.addScaledVector(off, k);
          st.gap = off.length() * k;
        }
      });
      return st;
    },
    // Badminton: the game lets a player return a shuttle that is up to 4.7 m above the floor, far over a 2 m figure's
    // head, and swings the arm in one fixed plane, so racket and shuttle never meet. Film-only, per frame: (1) the
    // drawn shuttle's height is compressed above 1.6 m (same floor track, same timing, lower arc) so every hit is
    // within a jump's reach; (2) in the last 0.3 s before the game's hit the hitter jumps and leans toward the shuttle and
    // the arm turns from its game pose onto it, so the racket head is on the shuttle at the hit and it leaves from the
    // strings; over the next 0.3 s the offsets ease out into the game's own swing.
    badminton(shuttle, lastHit, now, scale) {
      const V = shuttle.position.constructor, Q = shuttle.quaternion.constructor;
      const players = [];
      __qa.scene.traverse((o) => {
        if (!o.isGroup || Math.abs(o.position.y - 0.19) > 1e-3) return;
        const arm = o.children.find((c) => c.isGroup && Math.abs(c.position.x + 0.5) < 1e-3 && Math.abs(c.position.y - 1.13) < 1e-3);
        if (arm) players.push({ rig: o, arm, side: Math.abs(o.rotation.y) > 1 ? "player" : "opponent", u: 0, gap: 9, off: new V(), q: new Q(), hd: null });
      });
      if (players.length < 2) throw new Error("fix.badminton: players not found " + players.length);
      const head = new V(0, -0.45, 0.9), reach = head.length(), h0 = head.clone().normalize(), up = new V(0, 1, 0);
      const sh = new V(), d = new V(), q = new Q(), qi = new Q(), prev = new V(), vel = new V();
      let has = false, t0 = null, y0 = null;
      __fix.pre(() => {
        const sp = shuttle.position, t = now(), dt = t0 == null ? 0 : t - t0, yTrue = sp.y;
        if (t0 != null && dt <= 0) return; // the same frame drawn twice
        const vy = dt > 0 ? (yTrue - y0) / dt : 0;
        t0 = t; y0 = yTrue;
        if (sp.y > 1.6) sp.y = 1.6 + 1.3 * (1 - Math.exp(-(sp.y - 1.6) / 1.3));
        if (has && vel.copy(sp).sub(prev).lengthSq() > 1e-6) shuttle.quaternion.setFromUnitVectors(up, vel.normalize().negate());
        prev.copy(sp); has = true;
        for (const p of players) {
          // The game writes x and z every frame; y is ours.
          p.rig.position.y = 0.19;
          // Time until the game will let this player hit (its rule: shuttle at most 4.7 high and within 1.65 on the floor).
          const hd = Math.hypot(sp.x - p.rig.position.x, sp.z - p.rig.position.z), R = 1.65 * scale;
          const closing = p.hd != null && dt > 0 ? (p.hd - hd) / dt : 0;
          p.hd = hd;
          let tth = Infinity;
          if (lastHit() !== p.side) {
            const ty = yTrue <= 4.88 ? 0 : vy < 0 ? (yTrue - 4.88) / -vy : Infinity;
            const th = hd <= R ? 0 : closing > 0 ? (hd - R) / closing : Infinity;
            tth = Math.max(ty, th);
          }
          const target = 1 - sm(0.03, 0.3, tth);
          const rising = target >= p.u;
          p.u = rising ? target : Math.max(0, p.u - dt / 0.3);
          if (p.u <= 0) { p.gap = 9; continue; }
          p.rig.updateMatrixWorld(true);
          sh.copy(p.arm.position).applyMatrix4(p.rig.matrixWorld);
          if (rising) {
            // Reaching: jump and lean in by what the arm cannot cover, and turn the arm onto the shuttle.
            d.copy(sp).sub(sh);
            const dist = d.length();
            d.normalize();
            p.off.copy(d).multiplyScalar(Math.max(0, dist - reach)); p.off.y = Math.max(0, p.off.y);
            sh.addScaledVector(p.off, p.u);
            d.copy(sp).sub(sh).normalize();
            qi.copy(p.rig.getWorldQuaternion(qi)).invert();
            p.q.setFromUnitVectors(h0, d.applyQuaternion(qi));
          }
          // After the hit the same offsets ease out, so the follow-through blends into the game's own swing.
          const e = p.u * p.u * (3 - 2 * p.u);
          p.rig.position.addScaledVector(p.off, rising ? p.u : e);
          p.arm.quaternion.slerp(p.q, rising ? Math.min(1, p.u * 1.5) : e);
          p.rig.updateMatrixWorld(true);
          p.gap = d.copy(head).applyMatrix4(p.arm.matrixWorld).distanceTo(sp);
        }
      });
      return { players, reach };
    },
    // Rowing: the crew meshes have their arms baked straight ahead and the oar handles swing through the rowers'
    // laps and backs. Per frame: the oarlocks sit a little sternward and higher, the blade is squared and buried while
    // it travels bow to stern and feathered clear of the water on the way back, and each rower's arms are re-posed
    // from the shoulders to two grips on the handle.
    rowing() {
      const V = __qa.camera.position.constructor, M = __qa.camera.matrixWorld.constructor;
      const shells = [];
      __qa.scene.traverse((o) => {
        if (o.isGroup && o.children.length === 4 && o.children.every((c) => c.userData?.seat !== undefined)) {
          const root = o.parent;
          const oars = root.children.find((g) => g.isGroup && g !== o && g.children.length === 4 && g.children.every((c) => c.isGroup && c.children.length === 2 && Math.abs(c.position.y - 0.4) < 1e-3));
          if (!oars) throw new Error("fix.rowing: oars not found");
          // Riggers and pins follow the oarlocks 0.35 m sternward.
          let moved = 0;
          root.traverse((n) => {
            const y = n.position.y, ax = Math.abs(n.position.x);
            if (n.parent !== oars && n !== root && ((Math.abs(ax - 0.59) < 1e-3 && Math.abs(y - 0.34) < 1e-3) || (Math.abs(ax - 0.75) < 1e-3 && Math.abs(y - 0.42) < 1e-3))) { n.position.z += 0.35; n.position.y += Math.abs(y - 0.42) < 1e-3 ? 0.02 : 0; moved++; }
          });
          const crew = o.children.map((r) => {
            const g = r.children[0].geometry, pos = g.getAttribute("position"), nor = g.getAttribute("normal");
            const nb = (pos.count - 11 * 420) / 10;
            if (!Number.isInteger(nb) || nb <= 0) throw new Error("fix.rowing: unexpected rower geometry " + pos.count);
            // Part order in RowingCrew.makeRower: seat, torso ball, torso box, stripe, neck, head, nose, cap, brim, then per
            // side: eye, shoulder, ARM box, HAND ball, leg, shoe. Balls are 420 vertices, boxes nb.
            const base = 4 * nb + 5 * 420, side = 3 * 420 + 3 * nb;
            const arms = [0, 1].map((k) => ({ h: k ? 1 : -1, arm: base + k * side + 2 * 420, hand: base + k * side + 2 * 420 + nb }));
            return { r, pos, nor, p0: pos.array.slice(), n0: nor.array.slice(), nb, arms };
          });
          shells.push({ root, oars: oars.children, crew, moved });
        }
      });
      if (!shells.length) throw new Error("fix.rowing: no shells");
      __fix.rowShells = shells;
      const ex = new V(), ey = new V(), ez = new V(), up = new V(0, 1, 0), inv = new M(), g = new V(), s = new V();
      const seats = [-1.8, -0.6, 0.6, 1.8];
      // World position of one oar blade (the one nearest a point when first asked), for the object-lock take.
      let pick = null;
      __fix.blade = (x, z) => {
        if (!pick) { let best = 1e9; for (const sh of shells) for (const oar of sh.oars) { oar.updateWorldMatrix(true, true); oar.children[1].getWorldPosition(g); const d = Math.hypot(g.x - x, g.z - z); if (d < best) { best = d; pick = oar.children[1]; } } }
        pick.parent.updateWorldMatrix(true, true);
        let mesh = pick; pick.traverse((o) => { if (o.geometry && mesh === pick && !pick.geometry) mesh = o; });
        if (!mesh.geometry) return pick.getWorldPosition(new V()).toArray();
        mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox();
        const b = mesh.geometry.boundingBox; mesh.updateWorldMatrix(true, false);
        return new V().addVectors(b.min, b.max).multiplyScalar(0.5).applyMatrix4(mesh.matrixWorld).toArray();
      };
      // The point of that blade's box nearest a lens looking along D (the end the lens meets first).
      __fix.bladeTip = (x, z, D) => {
        const c = __fix.blade(x, z); let mesh = pick; pick.traverse((o) => { if (o.geometry && mesh === pick && !pick.geometry) mesh = o; });
        if (!mesh.geometry) return c;
        const b = mesh.geometry.boundingBox; let h = 0;
        for (let i = 0; i < 8; i++) { g.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrixWorld); h = Math.max(h, -((g.x - c[0]) * D[0] + (g.y - c[1]) * D[1] + (g.z - c[2]) * D[2])); }
        return [c[0] - D[0] * h, c[1] - D[1] * h, c[2] - D[2] * h];
      };
      __fix.rowLog = () => shells.map((sh) => { const l = sh.log.splice(0).slice(-4); return [l[0][0], l[0][1], Math.min(...l.map((e) => e[2])), Math.max(...l.map((e) => e[2]))]; });
      __fix.pre(() => {
        for (const sh of shells) {
          sh.oars.forEach((oar, i) => {
            const side = i % 2 ? 1 : -1, blade = oar.children[1];
            // The hook can run more than once per game frame; only re-read the game's pose when the game has rewritten it.
            const m = (oar.userData.fix ??= {});
            if (oar.rotation.y !== m.wy || blade.rotation.x !== m.wx) { m.phi = oar.rotation.y * side; m.drive = blade.rotation.x === 0; }
            const phi = m.phi, sweep = phi / 1.35 + 0.5, gameDrive = m.drive;
            // The blade is in the water while it travels bow to stern, which is the game's "recovery" half.
            const k = 1 - sweep, depth = gameDrive ? 0 : sm(0, 0.14, k) * (1 - sm(0.86, 1, k));
            oar.position.set(side * 0.75, 0.48, seats[i] + 0.35);
            oar.rotation.y = phi * 0.75 * side;
            oar.rotation.z = -side * (0.05 + 0.21 * depth);
            blade.rotation.x = (Math.PI / 2) * sm(0, 0.5, depth);
            m.wy = oar.rotation.y; m.wx = blade.rotation.x;
            oar.updateMatrix();
            { oar.updateWorldMatrix(true, true); blade.getWorldPosition(g); (sh.log ??= []).push([+k.toFixed(2), +depth.toFixed(2), +g.y.toFixed(2)]); }
            const c = sh.crew[i], r = c.r;
            r.updateMatrix(); inv.copy(r.matrix).invert();
            for (const arm of c.arms) {
              const d = arm.h === side ? 0.55 : 0.9;
              g.set(-d * side, 0.02, 0).applyMatrix4(oar.matrix).applyMatrix4(inv); // grip, rower-local
              s.set(arm.h * 0.24, 0.41, 0.04);
              ez.copy(g).sub(s); const len = ez.length(); ez.normalize();
              ex.crossVectors(up, ez).normalize(); ey.crossVectors(ez, ex);
              const P = c.pos.array, N = c.nor.array, P0 = c.p0, N0 = c.n0;
              for (let v = arm.arm; v < arm.arm + c.nb; v++) {
                const o = v * 3, ux = P0[o] - arm.h * 0.23, uy = P0[o + 1] - 0.3, w = (P0[o + 2] + 0.01) / 0.48;
                P[o] = s.x + ez.x * len * w + ex.x * ux + ey.x * uy; P[o + 1] = s.y + ez.y * len * w + ex.y * ux + ey.y * uy; P[o + 2] = s.z + ez.z * len * w + ex.z * ux + ey.z * uy;
                const nx = N0[o], ny = N0[o + 1], nz = N0[o + 2];
                N[o] = ex.x * nx + ey.x * ny + ez.x * nz; N[o + 1] = ex.y * nx + ey.y * ny + ez.y * nz; N[o + 2] = ex.z * nx + ey.z * ny + ez.z * nz;
              }
              for (let v = arm.hand; v < arm.hand + 420; v++) {
                const o = v * 3, ux = P0[o] - arm.h * 0.23, uy = P0[o + 1] - 0.3, uz = P0[o + 2] - 0.45;
                P[o] = g.x + ex.x * ux + ey.x * uy + ez.x * uz; P[o + 1] = g.y + ex.y * ux + ey.y * uy + ez.y * uz; P[o + 2] = g.z + ex.z * ux + ey.z * uy + ez.z * uz;
                const nx = N0[o], ny = N0[o + 1], nz = N0[o + 2];
                N[o] = ex.x * nx + ey.x * ny + ez.x * nz; N[o + 1] = ex.y * nx + ey.y * ny + ez.y * nz; N[o + 2] = ex.z * nx + ey.z * ny + ez.z * nz;
              }
            }
            c.pos.needsUpdate = true; c.nor.needsUpdate = true;
          });
        }
      });
      // Sanity for the log: the arm ranges must be skin, i.e. the same colour as the hand range.
      const c0 = shells[0].crew[0], col = c0.r.children[0].geometry.getAttribute("color").array, at = (v) => [col[v * 3], col[v * 3 + 1], col[v * 3 + 2]].map((x) => +x.toFixed(2)).join(",");
      return { shells: shells.length, moved: shells.map((x) => x.moved), nb: c0.nb, armColour: c0.arms.map((x) => at(x.arm) + "|" + at(x.arm + c0.nb - 1) + "|" + at(x.hand) + "|" + at(x.hand + 419) + " prev " + at(x.arm - 1) + " next " + at(x.hand + 420)) };
    },
  };
}
