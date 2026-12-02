import { steady, check } from "../../harness/steady.mjs";
// Shared code for the Kappa Sigma sequence (k1, k2).
// The camera rides a spline, but its speed along the spline is cut to the 129 BPM kick: one surge per beat
// (27.907 frames at 60 fps), decaying until the next one. The per-frame cameras are precomputed here in Node
// and baked into the page-side frame function, so the page needs no helper code.
import { cameraPath } from "../../harness/camera.mjs";
export const BEAT = (60 * 60) / 129; // frames at 60 fps
export const HANDLE = 8;

// keys: [{ u, pos, target, fov, roll }] with u in 0..1 (path progress, not time).
// base(x): slow speed envelope over x = frame / frames (may exceed 1 in the handle). kick: surge size.
export function beatTable({ keys, frames, base, kick = 1, floor = 0.45, decay = 3.2, near = 0.15, far = 3000 }) {
  const at = cameraPath({ keys: keys.map((k) => ({ ...k, t: k.u })), rest: false });
  const n = frames + HANDLE, w = [];
  for (let f = 0; f < n; f++) {
    const phase = (f % BEAT) / BEAT, into = f - Math.floor(f / BEAT) * BEAT;
    const attack = Math.min(1, (into + 1) / 3); // three-frame attack so the surge is a push, not a jump
    const prev = Math.exp(-decay); // level left over from the previous beat
    const pulse = prev + (Math.exp(-decay * phase) - prev) * attack + (1 - attack) * 0;
    w.push(base(f / frames) * (floor + kick * pulse));
  }
  const total = w.reduce((a, b) => a + b, 0), table = [];
  let acc = 0;
  for (let f = 0; f < n; f++) {
    const c = at(acc / total);
    table.push([...c.pos, ...c.target, c.fov, c.roll].map((v) => +v.toFixed(5)));
    acc += w[f];
  }
  return { table, near, far };
}

// The app re-shows the "you are here" arrow every frame and remounts it when the avatar sits, so it is hidden
// by mesh, every frame.
const HIDE_ARROW = `__qa.scene.traverse((o) => { if (o.name === "player-location-arrow") o.traverse((m) => { if (m !== o) m.visible = false; }); });`;

// Page-side frame function with the camera table inlined. `extra` is JS source run after the camera is set;
// it sees t, f, fps, i (60 fps frame index) and beat (frames per beat).
export function frameFn({ table, near, far }, extra = "") {
  return new Function("t", "f", "fps", `
    const T = ${JSON.stringify(table)};
    const i = Math.max(0, Math.min(T.length - 1, Math.round(t * 60))), c = T[i], beat = ${BEAT};
    window.__film.cam = { pos: [c[0], c[1], c[2]], target: [c[3], c[4], c[5]], fov: c[6], roll: c[7], near: ${near}, far: ${far} };
    ${HIDE_ARROW}
    ${extra}
  `);
}

// Node side, before time is frozen: Stanford at 22:00.
export async function stanfordNight(page) {
  await page.evaluate(() => { __film.world("stanford"); __film.hour(22); });
  await page.waitForFunction(() => __film.G().world === "stanford" && !__film.G().traveling, null, { timeout: 600000 });
  await page.waitForTimeout(12000);
}

// Page-side setup run once after time is frozen. The first frame drawn after the freeze comes out blank white,
// and LODs and culling follow the camera, so the opening camera is held for `warm` throwaway frames first.
// `hidden` names scene objects whose meshes are switched off (the app re-shows the arrow group itself every
// frame, so its meshes are hidden instead). `before` / `after` are JS source run before / after the warm-up.
export function setupFn({ table, near, far }, { before = "", hidden = ["player-location-arrow"], warm = 40, after = "" } = {}) {
  const c = table[0];
  const AsyncFunction = (async () => {}).constructor;
  const hide = `for (const n of [${hidden.map((n) => JSON.stringify(n)).join(", ")}]) __qa.scene.getObjectByName(n)?.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.visible = false; });`;
  return new AsyncFunction(`
    ${before}
    ${hide}
    window.__film.cam = { pos: [${c[0]}, ${c[1]}, ${c[2]}], target: [${c[3]}, ${c[4]}, ${c[5]}], fov: ${c[6]}, roll: ${c[7]}, near: ${near}, far: ${far} };
    for (let n = 0; n < ${warm}; n++) window.__film.frame(0, 0, 1000 / 60);
    ${after}
    await window.__film.grab(); // the first canvas read-back after the freeze is the blank one; spend it here
  `);
}

// ---- Steady flight (director's camera rule): level horizon, one arc, lens along the direction of travel,
// constant speed. Built with the shared rig and checked at build time; check() throws if the shot would swing.
export function steadyTable(id, way, { frames, fov = 58, smooth = 0.5, ahead = 8, pitch = 0, near = 0.1, far = 3000 }) {
  // The rig's smoothing clamps at the ends, which would ease the speed in and out. Run it on a path extended by
  // PAD frames of straight travel at both ends and keep the middle, so the speed is constant from frame 0 to the last handle.
  const PAD = 45, seg = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  let L = 0; for (let i = 1; i < way.length; i++) L += seg(way[i], way[i - 1]);
  const ext = (a, b) => { const d = ((L / frames) * PAD) / seg(a, b); return a.map((v, i) => v + (v - b[i]) * d); };
  const long = [ext(way[0], way[1]), ...way, ext(way[way.length - 1], way[way.length - 2])];
  const rig = steady(long, { frames: frames + 2 * PAD, fov, smooth, ahead, pitch, handles: HANDLE }).slice(PAD, PAD + frames + HANDLE);
  const lint = check(rig, 60, undefined, id);
  return { table: rig.map((c) => [...c.pos, ...c.target, c.fov, 0].map((v) => +v.toFixed(5))), near, far, lint };
}

// ---- Film-only scene corrections (owner: "Even though on website it's not like that we can do some edits like
// that for the video"). Page-side JS run at capture time against the live three.js scene; nothing under src/ changes.
// The app's own three.js module instance, found from a served source file so constructors match the scene's.
export const DOOR_LIGHT = 0xf5a040; // the warm light behind the front door, shared by k1's hallway and k2's first frames
export const FILM_THREE = `
  const __s = await (await fetch("/src/game/world/PlayerMarker.tsx")).text();
  const THREE = await import(__s.match(/from "([^"]*three[.]js[^"]*)"/)[1]);
`;

// k1: the Kappa Sigma front door is baked shut into the house mesh. Remove the baked door, cut the doorway out of
// the front wall, and put back a frame, a dark hallway and a hinged door leaf (window.__ksigDoor) that can swing in.
export const OPEN_FRONT_DOOR = `
  ${FILM_THREE}
  {
    const house = __qa.scene.getObjectByName("KappaShell-baked"); house.updateMatrixWorld(true);
    const g = house.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index, v = new THREE.Vector3();
    const inv = house.matrixWorld.clone().invert(), W = (i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(house.matrixWorld);
    // 1. baked frame, panel and knob: collapse their vertices to one point inside the house
    const sink = new THREE.Vector3(17, 1.8, 16.5).applyMatrix4(inv); let moved = 0;
    for (let i = 0; i < pos.count; i++) { const p = W(i); if (p.x > 15.88 && p.x < 18.12 && p.y > 0.36 && p.y < 3.225 && p.z > 17.96 && p.z < 18.58) { pos.setXYZ(i, sink.x, sink.y, sink.z); moved++; } }
    pos.needsUpdate = true;
    // 2. the front wall face behind the door: drop its triangles and rebuild it around the opening
    let face = null, cut = 0;
    for (let t = 0; t < idx.count; t += 3) {
      const a = W(idx.getX(t)), b = W(idx.getX(t + 1)), c = W(idx.getX(t + 2));
      if (Math.abs(a.z - 17.95) > 0.04 || Math.abs(b.z - 17.95) > 0.04 || Math.abs(c.z - 17.95) > 0.04) continue;
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
      if (x1 - x0 < 6 || y1 - y0 < 3) continue;
      const i0 = idx.getX(t); face = face ?? { x0, x1, y0, y1, z: a.z, rgb: [col.getX(i0), col.getY(i0), col.getZ(i0)] };
      face.x0 = Math.min(face.x0, x0); face.x1 = Math.max(face.x1, x1); face.y0 = Math.min(face.y0, y0); face.y1 = Math.max(face.y1, y1);
      idx.setX(t + 1, i0); idx.setX(t + 2, i0); cut++;
    }
    idx.needsUpdate = true;
    const root = new THREE.Group(); root.name = "film-ksig-door"; __qa.scene.add(root);
    const lit = (rgb) => { const m = house.material.clone(); m.vertexColors = false; m.map = null; m.color.setRGB(rgb[0], rgb[1], rgb[2]); return m; };
    const box = (x0, x1, y0, y1, z0, z1, mat, parent = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = false; m.receiveShadow = false; parent.add(m); return m; };
    const O = { x0: 16.14, x1: 17.86, y0: 0.52, y1: 3.01 }, F = { x0: 15.91, x1: 18.09, y0: 0.39, y1: 3.21 };
    if (face) { const wall = lit(face.rgb), z = face.z;
      box(face.x0, F.x0, face.y0, face.y1, z - 0.02, z, wall); box(F.x1, face.x1, face.y0, face.y1, z - 0.02, z, wall);
      box(F.x0, F.x1, F.y1, face.y1, z - 0.02, z, wall); box(F.x0, F.x1, face.y0, F.y0, z - 0.02, z, wall); }
    const wood = lit([0.21, 0.18, 0.155]);
    box(F.x0, O.x0, F.y0, F.y1, 17.93, 18.28, wood); box(O.x1, F.x1, F.y0, F.y1, 17.93, 18.28, wood);
    box(O.x0, O.x1, O.y1, F.y1, 17.93, 18.28, wood); box(O.x0, O.x1, F.y0, O.y0, 17.93, 18.28, wood);
    // 3. a dark hallway behind the doorway, seen from inside
    const hall = box(16.0, 18.0, 0.45, 3.1, 12.5, 18.0, new THREE.MeshBasicMaterial({ color: 0x020203, side: THREE.BackSide, toneMapped: false, fog: false }));
    // warm party light behind the door: the hallway glows and spills onto the leaf, the frame and the porch as it opens
    const inL = new THREE.PointLight(${DOOR_LIGHT}, 0, 9, 1.6), outL = new THREE.PointLight(${DOOR_LIGHT}, 0, 12, 1.6);
    inL.position.set(17, 2.1, 17.2); outL.position.set(17, 2.3, 19.2); root.add(inL, outL);
    const dark = new THREE.Color(0x020203), warm = new THREE.Color(${DOOR_LIGHT});
    window.__ksigSpill = (u) => { hall.material.color.copy(dark).lerp(warm, u); inL.intensity = 60 * u; outL.intensity = 22 * u; };
    // 4. the door leaf, hinged on its left edge, swinging into the hallway
    const leaf = new THREE.Group(); leaf.position.set(O.x0, 0, 18.31); root.add(leaf);
    box(0, O.x1 - O.x0, O.y0, O.y1, -0.09, 0.09, lit([0.07, 0.125, 0.095]), leaf);
    box(1.38, 1.5, 1.62, 1.74, 0.09, 0.17, lit([0.6, 0.47, 0.2]), leaf);
    window.__ksigDoor = leaf; window.__ksigDoorInfo = { moved, cut, face };
  }
`;

// k2: the house interior is a cut-away with no ceiling and no right or front wall, so a level camera sees the void.
// Close the room: a ceiling at the top of the existing walls and plain walls on the open sides.
export const CLOSE_PARTY_ROOM = `
  ${FILM_THREE}
  {
    __qa.scene.updateMatrixWorld(true);
    let top = 0; const v = new THREE.Vector3();
    __qa.scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry?.attributes?.position) return; const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < 19.5 && Math.abs(v.z) < 21.5 && v.y < 9 && v.y > top) top = v.y; } });
    const H = Math.max(4.2, top) + 0.02, root = new THREE.Group(); root.name = "film-ksig-room"; __qa.scene.add(root);
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, emissive: c, emissiveIntensity: 0.015 });
    const box = (x0, x1, y0, y1, z0, z1, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = false; b.receiveShadow = false; root.add(b); };
    const wall = mat(0xd9ccb0);
    box(-19.4, 18, H, H + 0.3, -21.4, 22.6, mat(0xb9a98a)); // ceiling
    box(17.45, 17.8, -0.5, H, -21.4, 22.6, wall); // right side
    box(-19.4, 18, -0.5, H, 22.3, 22.6, wall); // front
    box(-19.4, -19.05, -0.5, H, -21.4, 22.6, wall); // behind the left wall, shows only above it
    box(-19.4, 18, -0.5, H, -21.4, -21.05, wall); // behind the back wall, shows only above it
    window.__ksig = Object.assign(window.__ksig ?? { beat: -1, half: -1 }, { exp: __qa.gl.toneMappingExposure, H });
    // Ring joins: a black card just in front of the lens (opacity 1 - __ksig.k) makes the first and last frames exact black.
    const card = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    card.renderOrder = 1e6; card.frustumCulled = false; card.visible = false; __qa.scene.add(card);
    const gl = __qa.gl, draw = gl.render.bind(gl), P = new THREE.Vector3(), D = new THREE.Vector3();
    gl.render = (sc, cm) => { const c = window.__film.cam, k = window.__ksig.k;
      if (c && k != null && k < 0.999 && cm === __qa.camera) { P.fromArray(c.pos); D.fromArray(c.target).sub(P).normalize(); card.position.copy(P).addScaledVector(D, 0.3); card.lookAt(P); card.material.opacity = 1 - k; card.visible = true; } else card.visible = false;
      if (cm === __qa.camera) window.__party?.light?.();
      return draw(sc, cm); };
  }
`;

// The party (ring chain v3). Film-only: a crowd built from the engine's own villager models (the baked "sculpt" cast and
// its SculptBatch renderer, posed through the engine's own skeleton), a pong ball thrown into the cup the camera is
// in, the inside of that cup, a speaker stack by the record cabinet, and party light. Everything is a pure function
// of the frame index, so the shot can be rendered in chunks.
// Runs after CLOSE_PARTY_ROOM in the same page script (uses its THREE and window.__ksig).
// people: [{ at: [x, z], yaw, style, off, amp }]; cup: [x, rimY, z]; speaker: { at: [x, y, z], dir: [dx, dz] }.
export const PARTY = ({ people, cup, release, land, speaker, upTo }) => `
  {
    const rt = await import("/src/game/world/character/sculpt/runtime.ts"), us = await import("/src/game/world/character/sculpt/useSculpt.ts"),
      npcs = await import("/src/game/core/npcs.ts"), sk = await import("/src/game/world/character/skeleton.ts");
    const cast = rt.castNow(); if (!cast) throw new Error("sculpt cast not loaded");
    const S = 1.25, RF = ${release}, LF = ${land}, CUP = ${JSON.stringify(cup)}, spec = ${JSON.stringify(people)}, SPK = ${JSON.stringify(speaker)};
    const want = ["student", "classmate", "teammate", "hooper", "runner", "musician", "producer", "skater", "drummer", "rower", "coxswain", "lifter", "researcher", "maker", "regular", "busker", "photographer", "shuttle-player", "rebounder", "record-shopper", "dog-walker", "play-caller", "visitor", "neighbor"];
    const chars = want.map((id) => npcs.villagers.find((v) => v.id === id)).filter((v) => v && cast.has(v.figure ?? v.id)).map(us.sculptCharFor);
    // the thrower and the people reaching over the cup need empty hands
    const free = chars.filter((c) => !c.holds?.holdL && !c.holds?.holdR), busy = chars.filter((c) => !free.includes(c));
    const order = spec.map((c) => ((c.style === "throw" || c.style === "lean") && free.length ? free : busy.length ? busy : free).shift());
    const batch = new rt.SculptBatch(cast, order, "hero"); batch.mesh.castShadow = false; batch.mesh.name = "film-ksig-crowd"; __qa.scene.add(batch.mesh);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), base = new THREE.Matrix4(), size = new THREE.Vector3(S, S, S), at = new THREE.Vector3();
    const sm = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    const poseFor = (c, i, beat) => {
      const ph = i / beat + c.off, b = (1 + Math.cos(2 * Math.PI * ph)) / 2, sw = Math.sin(Math.PI * ph), p = sk.restPose();
      let h = 0.42 * b * c.amp;
      p.chestRoll = -0.09 * sw; p.chestYaw = 0.16 * sw; p.headRoll = 0.07 * sw; p.headPitch = 0.13 * b;
      if (c.style === "up") { p.armL = p.armR = 2.75 + 0.2 * b; p.spreadL = p.spreadR = 0.3 + 0.1 * sw; p.elbowL = p.elbowR = 0.35 + 0.35 * (1 - b); }
      else if (c.style === "pump") { p.armR = 2.5 + 0.4 * (1 - b); p.elbowR = 0.3 + 1.0 * b; p.spreadR = 0.2; p.armL = 0.5; p.elbowL = 1.4; p.spreadL = 0.15; }
      else if (c.style === "groove") { p.armL = 0.7 + 0.35 * sw; p.armR = 0.7 - 0.35 * sw; p.elbowL = p.elbowR = 1.45; p.spreadL = p.spreadR = 0.25; }
      else if (c.style === "throw") { // aim, throw (release at RF), then arms up when the ball lands
        const u = sm((i - (RF - 16)) / 16), won = sm((i - LF) / 10);
        p.armR = 1.5 + 0.9 * u; p.elbowR = 1.9 - 1.7 * u; p.spreadR = 0.1; p.armL = 0.4; p.elbowL = 0.9; p.chestYaw = 0.25 - 0.4 * u; p.chestRoll = 0; p.headRoll = 0; p.headPitch = 0;
        h = 0.14 + (0.42 * b * c.amp - 0.14) * won;
        if (won > 0) { p.armL = 0.4 + (2.75 + 0.2 * b - 0.4) * won; p.armR = 2.4 + (2.75 + 0.2 * b - 2.4) * won; p.spreadL = p.spreadR = 0.3 * won; p.elbowL = 0.9 + (0.4 - 0.9) * won; p.chestYaw = -0.15 * (1 - won); }
      } else if (c.style === "lean") { // bent over the cup, looking down into it, elbows out; legs stay upright under the hips
        const L = (c.lean ?? 0.6) + 0.05 * b; p.lean = L; p.hipL = p.hipR = L; p.headPitch = 0.45 + 0.08 * b; p.chestRoll = p.headRoll = 0; p.chestYaw = 0.08 * sw;
        p.armL = p.armR = 0.2; p.elbowL = p.elbowR = 0.5 + 0.3 * b; p.spreadL = p.spreadR = 0.45; p.talk = 0.6 * b; return p;
      }
      // feet stay planted: thigh forward h, shin back 2h, foot level, and the body drops by what the bent legs lose
      p.hipL = p.hipR = h; p.kneeL = p.kneeR = 2 * h; p.ankleL = p.ankleR = h; p.bob = -(sk.SK.thigh + sk.SK.shin) * (1 - Math.cos(h));
      return p;
    };
    const baseFor = (c) => { at.set(c.at[0], 0, c.at[1]); q.setFromAxisAngle(up, c.yaw); return base.compose(at, q, size); };

    // the inside of the red cup, as the camera sees it from the bottom: black deep down, red toward the rim.
    // Drawn on its inner face only, so nothing of it shows from outside. It hangs just off the end of the pong table and
    // below its top: under the table's own cups the table would block the view up, and from table height the faces
    // of people standing round it are too far off the lens axis to be seen.
    const R = 0.16, DEEP = 0.92, tube = new THREE.CylinderGeometry(R, R * 0.8, DEEP, 48, 24, true), tp = tube.attributes.position, tc = new Float32Array(tp.count * 3), red = new THREE.Color(0xb3261e), cc = new THREE.Color();
    for (let k = 0; k < tp.count; k++) { const u = Math.pow(Math.max(0, tp.getY(k) / DEEP + 0.5), 2.2); cc.setRGB(red.r * u, red.g * u, red.b * u); tc.set([cc.r, cc.g, cc.b], k * 3); }
    tube.setAttribute("color", new THREE.BufferAttribute(tc, 3));
    const inside = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false, fog: false })); inside.position.set(CUP[0], CUP[1] - DEEP / 2, CUP[2]); inside.name = "film-ksig-cup"; __qa.scene.add(inside);
    const floorCap = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, fog: false })); floorCap.rotation.x = -Math.PI / 2; floorCap.position.set(CUP[0], CUP[1] - DEEP, CUP[2]); __qa.scene.add(floorCap);

    // pong ball: in the thrower's hand, an arc to the rim of the cup landing on a kick, then down the cup past the lens
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6, emissive: 0xf4f1ea, emissiveIntensity: 0.45 }));
    ball.name = "film-ksig-ball"; __qa.scene.add(ball);
    const thrower = spec.findIndex((c) => c.style === "throw"), rel = new THREE.Vector3(), IN = [CUP[0] + 0.05, CUP[1] + 0.05, CUP[2] + 0.03];
    const handAt = (i, beat, out) => { const J = sk.solveJoints(poseFor(spec[thrower], i, beat), baseFor(spec[thrower])); return out.set(0, -0.07, 0.05).applyMatrix4(J.handR); };

    // speaker stack: the round thing the shot ends in. Cabinet, two cones that kick on the beat, black dust caps;
    // behind the head-height cone the cabinet is black inside, so the frame is black once the lens is through.
    const spk = new THREE.Group(); spk.name = "film-ksig-speaker"; spk.position.set(SPK.at[0], 0, SPK.at[2]); spk.rotation.y = Math.atan2(-SPK.dir[0], -SPK.dir[1]); __qa.scene.add(spk); // local +z faces the camera
    const std = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.1 }), blk = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const Y = SPK.at[1], TOP = Y + 1.0, cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, TOP, 1.9), std(0x1b1c20)); cab.position.set(0, TOP / 2, -0.95 - 0.25); spk.add(cab);
    const void_ = new THREE.Mesh(new THREE.BoxGeometry(1.6, TOP - 0.1, 1.8), blk); void_.position.copy(cab.position); spk.add(void_);
    const cones = [[Y, 0.68], [Y - 1.25, 0.5]].map(([y, r]) => { const g = new THREE.Group(); g.position.set(0, y, 0); spk.add(g);
      const rim = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 48), std(0x6f7278, 0.4)); rim.position.z = 0.012; g.add(rim);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.42, 0.24, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x2c2d33, roughness: 0.9, side: THREE.DoubleSide })); cone.rotation.x = Math.PI / 2; cone.position.z = -0.11; g.add(cone);
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.27, 48, 1, true), std(0x1b1c20)); basket.rotation.x = Math.PI / 2; basket.position.z = -0.125; g.add(basket);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r * 0.45, 40), blk); cap.position.z = -0.2; g.add(cap);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 48), blk); hole.position.z = -0.24; g.add(hole); return g; });

    // party light. Extra point lights made every material recompile for minutes under software GL, so the party
    // light re-uses the scene's own four lights: the sun becomes an amber key from above, the fill a magenta / blue
    // wash along the camera's travel (it lights the faces turned to the lens), the sky light a dim violet whose
    // ground side lights the faces looking down into the cup. Glowing discs on the ceiling stand where the colour comes from.
    const H = window.__ksig.H, byName = {}; __qa.scene.traverse((o) => { if (o.isLight && o.name.startsWith("world-")) byName[o.name] = o; });
    const MAG = new THREE.Color(0xff2d95), BLU = new THREE.Color(0x3a6bff), AMB = new THREE.Color(0xff9a3c), wash = new THREE.Color();
    const disc = (c, x, z, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, fog: false })); m.rotation.x = Math.PI / 2; m.position.set(x, H - 0.01, z); __qa.scene.add(m); return m; };
    const discs = [[disc(0xff9a3c, CUP[0], CUP[2], 0.7), AMB, 0], [disc(0xff2d95, CUP[0] - 1.9, CUP[2] + 0.4, 0.45), MAG, 1], [disc(0x3a6bff, CUP[0] + 1.7, CUP[2] - 0.9, 0.45), BLU, 2], [disc(0xff2d95, -3, 8, 0.5), MAG, 1], [disc(0x3a6bff, -8, 11.5, 0.5), BLU, 2], [disc(0xff9a3c, -13, 14, 0.55), AMB, 0], [disc(0xff2d95, 10, 14, 0.45), MAG, 1]];
    const fillDir = new THREE.Vector3(-SPK.dir[0] * 30, 9, -SPK.dir[1] * 30);
    const P = (window.__party = { batch, spec, i: 0, beat: 27.9, up: ${upTo},
      step(i, beat) { P.i = i; P.beat = beat;
        spec.forEach((c, k) => batch.write(k, poseFor(c, i, beat), baseFor(c)));
        if (i <= RF) handAt(i, beat, ball.position);
        else if (i <= LF) { const u = (i - RF) / (LF - RF); handAt(RF, beat, rel); ball.position.set(rel.x + (IN[0] - rel.x) * u, rel.y + (IN[1] - rel.y) * u + 4 * 1.1 * u * (1 - u), rel.z + (IN[2] - rel.z) * u); }
        else ball.position.set(IN[0], IN[1] - (i - LF) * 0.07, IN[2]);
        ball.visible = ball.position.y > CUP[1] - DEEP + 0.1;
        const ph = i / beat, env = Math.exp(-3.2 * (ph - Math.floor(ph + 1e-6))); cones.forEach((g, k) => (g.position.z = 0.05 * env * (k ? 0.7 : 1))); },
      // called at the render call, after the app has set its own light levels for the frame
      light() { const ph = P.i / P.beat, b = Math.floor(ph + 1e-6), env = Math.exp(-3.2 * (ph - b)), odd = b % 2, lv = [0.45 + 0.55 * env, odd ? 0.25 : 0.4 + 0.6 * env, odd ? 0.4 + 0.6 * env : 0.25];
        const hemi = byName["world-hemisphere"], amb = byName["world-ambient"], sun = byName["world-sun"], fill = byName["world-fill"], cupK = 1 - sm((P.i - P.up) / 20);
        if (hemi) { hemi.intensity = 0.16 + 0.1 * env + cupK * (0.75 + 0.5 * env); hemi.color.setHex(0x7a3cff); hemi.groundColor?.copy(wash.setHex(0x30102a)).lerp(odd ? BLU : MAG, 0.75 * cupK).lerp(AMB, 0.35 * cupK); }
        if (amb) amb.intensity = 0.03;
        if (sun) { sun.color.copy(AMB); sun.intensity = 0.55 + 1.2 * env; sun.position.copy(sun.target.position).add(at.set(18, 60, 26)); }
        if (fill) { fill.color.copy(odd ? BLU : MAG); fill.intensity = 0.5 + 1.5 * env; fill.position.copy(fill.target.position).add(fillDir); }
        for (const [m, c, k] of discs) m.material.color.copy(c).multiplyScalar(lv[k]); },
    });
    P.step(0, ${BEAT});
  }
`;
