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
// it sees t, f, fps, i, iF and beat (frames per beat).
export function frameFn({ table, near, far }, extra = "") {
  return new Function("t", "f", "fps", `
    const T = ${JSON.stringify(table)};
    // i: table position at the (sub-frame) time, fractional under motion blur; iF: the whole delivered frame's index.
    // Move things from i; step light and colour from iF.
    const i = Math.max(0, Math.min(T.length - 1, t * 60)), iF = Math.max(0, Math.min(T.length - 1, Math.round((f * 60) / fps))), i0 = Math.floor(i), i1 = Math.min(T.length - 1, i0 + 1), k = i - i0, c = T[i0].map((v, n) => v + (T[i1][n] - v) * k), beat = ${BEAT};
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

// ksig: the house interior is a cut-away with no ceiling and no right or front wall, so a level camera sees the void.
// Close the room: a ceiling and plain walls on the open sides. The front wall stands at the room's real exit arch
// (posts at x = +-1.7, z = 19.3, lintel at 3.2) and leaves the arch open, so the lens can leave through it.
export const CLOSE_PARTY_ROOM = `
  ${FILM_THREE}
  {
    __qa.scene.updateMatrixWorld(true);
    const H = 6.9, root = new THREE.Group(); root.name = "film-ksig-room"; __qa.scene.add(root);
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, emissive: c, emissiveIntensity: 0.015 });
    const box = (x0, x1, y0, y1, z0, z1, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = false; b.receiveShadow = false; b.userData.noPop = true; root.add(b); };
    const wall = mat(0xd9ccb0), Z = 19.5;
    const lid = mat(0xb9a98a); lid.emissiveIntensity = 0.1; box(-19.4, 18, H, H + 0.3, -21.4, Z, lid); // ceiling
    { const beam = mat(0x4a2f1c), joist = mat(0x6b4a2e); beam.emissiveIntensity = joist.emissiveIntensity = 0.06; // timber beams across the room every 2.4 m, joists along it: the lid is no longer one flat colour
      for (let z = -20.2; z < Z; z += 2.4) box(-19.4, 18, H - 0.32, H, z - 0.13, z + 0.13, beam);
      for (let x = -18.2; x < 18; x += 1.2) box(x - 0.05, x + 0.05, H - 0.12, H, -21.4, Z, joist);
      // the walls above door height are timbered like the lid: a rail at 4.3 m and posts under each beam line
      box(-19.4, 18, 4.2, 4.45, Z - 0.28, Z - 0.2, beam); box(17.37, 17.45, 4.2, 4.45, -21.4, Z, beam); box(-19.05, -18.97, 4.2, 4.45, -21.4, Z, beam); box(-19.4, 18, 4.2, 4.45, -21.05, -20.97, beam);
      for (let x = -18.2; x < 18; x += 2.4) { if (Math.abs(x) > 2.2) box(x - 0.1, x + 0.1, -0.5, H, Z - 0.26, Z - 0.2, beam); else box(x - 0.1, x + 0.1, 3.39, H, Z - 0.26, Z - 0.2, beam); box(x - 0.1, x + 0.1, 4.45, H, -21.05, -20.99, beam); }
      for (let z = -20.2; z < Z; z += 2.4) { box(17.39, 17.45, -0.5, H, z - 0.1, z + 0.1, beam); box(-19.05, -18.99, 4.45, H, z - 0.1, z + 0.1, beam); } }
    box(17.45, 17.8, -0.5, H, -21.4, Z, wall); // right side
    box(-19.4, -1.875, -0.5, H, Z - 0.2, Z, wall); box(1.875, 18, -0.5, H, Z - 0.2, Z, wall); box(-1.875, 1.875, 3.39, H, Z - 0.2, Z, wall); // front, open at the exit arch
    box(-19.4, -19.05, -0.5, H, -21.4, Z, wall); // behind the left wall, shows only above it
    box(-19.4, 18, -0.5, H, -21.4, -21.05, wall); // behind the back wall, shows only above it
    
    // Outside the arch is the island itself: the hub world stays mounted while a room is shown, so it is switched back on
    // and dropped below the room, which puts the party a few floors up over the campus at night.
    const hub = __qa.scene.getObjectByName("hub-root"); if (hub) { hub.visible = true; hub.position.y = ${+(process.env.KSIG_HUBY ?? -5)}; hub.updateMatrixWorld(true); }
    window.__ksig = Object.assign(window.__ksig ?? {}, { H });
    // the party light is applied at the render call itself, after the app has set its own light levels for the frame
    const gl = __qa.gl, draw = gl.render.bind(gl);
    gl.render = (sc, cm) => { if (cm === __qa.camera) window.__party?.light?.(); return draw(sc, cm); };
  }
`;

// The party. Film-only: a crowd built from the engine's own villager models (the baked "sculpt" cast and its
// SculptBatch renderer, posed through the engine's own skeleton), a pong ball thrown into a cup, the inside of the
// cup as the lens sees it from the bottom, and party light. Everything is a pure function of the frame index, so
// the shot can be rendered in chunks.
// Runs after CLOSE_PARTY_ROOM in the same page script (uses its THREE and window.__ksig).
// people: [{ at: [x, z], yaw, style, off, amp, tall }]; cup: [x, rimY, z] of the cup the lens is in; target: rim of the
// table cup the ball is thrown at; release / land: frames of the throw; drop: frame the ball enters the lens's cup;
// inCup: [from, to] frames spent in the cup; fills: [[fromFrame, [dx, dz]]] direction the colour wash travels;
// day: frame from which the party light is off and the island's own light (set by the shot's hour) is left alone.
// pop: { centre: [x, z], radii: [per table frame], from } the pop-up wave (harness/popup.mjs); the crowd stands up with it.
// out: [from, to] frames over which the party light gives way to the island's own night light.
export const PARTY = ({ people, cup, target, release, land, drop, inCup, fills, out, day = 1e9, pop = null, key = [1.6, 16, 10] }) => `
  {
    const rt = await import("/src/game/world/character/sculpt/runtime.ts"), us = await import("/src/game/world/character/sculpt/useSculpt.ts"),
      npcs = await import("/src/game/core/npcs.ts"), sk = await import("/src/game/world/character/skeleton.ts");
    const cast = rt.castNow(); if (!cast) throw new Error("sculpt cast not loaded");
    const S = 1.25, RF = ${release}, LF = ${land}, DROP = ${drop}, CUP = ${JSON.stringify(cup)}, TGT = ${JSON.stringify(target)}, spec = ${JSON.stringify(people)}, IN_CUP = ${JSON.stringify(inCup)}, FILLS = ${JSON.stringify(fills)}, OUT = ${JSON.stringify(out)};
    const first = ["student", "classmate", "teammate", "hooper", "runner", "musician", "producer", "skater", "drummer", "rower", "coxswain", "lifter", "researcher", "maker", "regular", "busker", "photographer", "shuttle-player", "rebounder", "record-shopper", "dog-walker", "play-caller", "visitor", "neighbor"];
    const pool = npcs.villagers.filter((v) => !/grandmother|retiree|school-trip|pigeon|janggi/.test(v.id) && cast.has(v.figure ?? v.id)).sort((a, b) => (first.indexOf(a.id) + 99) % 99 - (first.indexOf(b.id) + 99) % 99);
    if (pool.length < spec.length) throw new Error("not enough villager figures for the crowd: " + pool.length);
    const chars = pool.map(us.sculptCharFor);
    // the thrower, the people bent over the cup and the ones handed a cup need empty hands
    const free = chars.filter((c) => !c.holds?.holdL && !c.holds?.holdR), busy = chars.filter((c) => !free.includes(c));
    const order = spec.map((c) => ((c.style === "throw" || c.style === "lean" || c.style === "talk") && free.length ? free : busy.length ? busy : free).shift());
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
      } else if (c.style === "talk") { // standing in a group with a cup: weight shifts, the free hand talks, the head turns to the others
        const t = Math.sin(Math.PI * ph * 0.5 + c.off * 5); h *= 0.3; p.headPitch = 0.04 * b; p.headYaw = 0.3 * t; p.chestYaw = 0.1 * t; p.chestRoll *= 0.4; p.talk = Math.max(0, Math.sin(ph * 5 + c.off * 9)) * 0.8;
        p.armR = 0.95 + 0.12 * b; p.elbowR = 1.5; p.spreadR = 0.1; p.armL = 0.35 + 0.3 * Math.max(0, t); p.elbowL = 0.6 + 0.7 * Math.max(0, t); p.spreadL = 0.15;
      } else if (c.style === "table") { // at the card table: bent a little over it, hands on the felt
        p.lean = 0.22; p.hipL = p.hipR = 0.22; p.armL = p.armR = 0.75; p.elbowL = p.elbowR = 0.55; p.spreadL = p.spreadR = 0.2; p.headPitch = 0.25 + 0.06 * b; p.chestRoll *= 0.3; p.headRoll *= 0.3; return p;
      } else if (c.style === "sit") { // on the big sofa: legs out along the cushion, leaning back, nodding, a cup raised
        p.lean = -0.22; p.hipL = p.hipR = Math.PI / 2 - 0.22; p.kneeL = 0.1; p.kneeR = 0.18; p.armR = 1.15 + 0.2 * b; p.elbowR = 1.3; p.armL = 0.5; p.elbowL = 0.8; p.spreadL = 0.2; p.chestRoll *= 0.5; return p;
      } else if (c.style === "lean") { // bent over the cup, looking down into it, elbows out; legs stay upright under the hips
        const L = (c.lean ?? 0.6) + 0.05 * b; p.lean = L; p.hipL = p.hipR = L; p.headPitch = 0.45 + 0.08 * b; p.chestRoll = p.headRoll = 0; p.chestYaw = 0.08 * sw;
        p.armL = p.armR = 0.2; p.elbowL = p.elbowR = 0.5 + 0.3 * b; p.spreadL = p.spreadR = 0.45; p.talk = 0.6 * b; return p;
      }
      // feet stay planted: thigh forward h, shin back 2h, foot level, and the body drops by what the bent legs lose
      p.hipL = p.hipR = h; p.kneeL = p.kneeR = 2 * h; p.ankleL = p.ankleR = h; p.bob = -(sk.SK.thigh + sk.SK.shin) * (1 - Math.cos(h));
      return p;
    };
    const POP = ${JSON.stringify(pop)}, back = (t) => { const u = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.5 * u * u * u + 1.5 * u * u; };
    const stand = (c, i) => { if (!POP || i < POP.from) return 1; const R = POP.radii[Math.min(POP.radii.length - 1, i)], d = Math.hypot(c.at[0] - POP.centre[0], c.at[1] - POP.centre[1]); return Math.max(0.02, back(1 - Math.min(1, Math.max(0, (d - (R - 4)) / 4)))); };
    const baseFor = (c, i = 0) => { const k = S * (c.tall ?? 1), g = stand(c, i); at.set(c.at[0], c.style === "sit" ? (c.seat ?? 1.3) - 0.69 * k : 0, c.at[1]); q.setFromAxisAngle(up, c.yaw); return base.compose(at, q, size.set(k, k * g, k)); };

    // the inside of the red cup, as the lens sees it from the bottom: dark deep down, red toward the rim.
    // Drawn on its inner face only, so nothing of it shows from outside. It hangs just off the end of the pong table and
    // below its top: under the table's own cups the table would block the view up, and from table height the faces
    // of people standing round it are too far off the lens axis to be seen.
    const R = 0.16, DEEP = 0.92, tube = new THREE.CylinderGeometry(R, R * 0.8, DEEP, 48, 24, true), tp = tube.attributes.position, tc = new Float32Array(tp.count * 3), red = new THREE.Color(0xb3261e), cc = new THREE.Color();
    for (let k = 0; k < tp.count; k++) { const u = 0.06 + 0.94 * Math.pow(Math.max(0, tp.getY(k) / DEEP + 0.5), 1.6); cc.setRGB(red.r * u, red.g * u, red.b * u); tc.set([cc.r, cc.g, cc.b], k * 3); }
    tube.setAttribute("color", new THREE.BufferAttribute(tc, 3));
    const inside = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false, fog: false })); inside.position.set(CUP[0], CUP[1] - DEEP / 2, CUP[2]); inside.name = "film-ksig-cup"; __qa.scene.add(inside);
    const floorCap = new THREE.Mesh(new THREE.CircleGeometry(R, 32), new THREE.MeshBasicMaterial({ color: 0x1c0605, toneMapped: false, fog: false })); floorCap.rotation.x = -Math.PI / 2; floorCap.position.set(CUP[0], CUP[1] - DEEP, CUP[2]); __qa.scene.add(floorCap);

    // pong ball: in the thrower's hand, an arc into the table cup landing on a kick; after the cut to the inside of
    // the cup it comes down past the lens
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6, emissive: 0xf4f1ea, emissiveIntensity: 0.45 }));
    ball.name = "film-ksig-ball"; __qa.scene.add(ball);
    const thrower = spec.findIndex((c) => c.style === "throw"), rel = new THREE.Vector3(), IN = [CUP[0] + 0.15, CUP[1] + 0.4, CUP[2] + 0.09]; // off the cup's axis, so the ball passes beside the lens and never covers it
    const handAt = (i, beat, out) => { const J = sk.solveJoints(poseFor(spec[thrower], i, beat), baseFor(spec[thrower])); return out.set(0, -0.07, 0.05).applyMatrix4(J.handR); };

    // a red cup (the pong table's own cup, smaller) in the right hand of everyone talking or sitting
    const cupGeo = new THREE.CylinderGeometry(0.13, 0.085, 0.24, 14, 1, true), cupMat = new THREE.MeshStandardMaterial({ color: 0xa94334, roughness: 0.45, side: THREE.DoubleSide });
    const cups = spec.map((c) => { if (c.style !== "talk" && c.style !== "sit") return null; const m = new THREE.Mesh(cupGeo, cupMat); m.castShadow = false; __qa.scene.add(m); return m; });

    // party light. Extra point lights made every material recompile for minutes under software GL, so the party
    // light re-uses the scene's own four lights: the sun becomes an amber key from above, the fill a magenta / blue
    // wash along the camera's travel (it lights the faces turned to the lens), the sky light a dim violet whose
    // ground side lights the faces looking down into the cup. Past the exit arch the island's own night light returns.
    const byName = {}; __qa.scene.traverse((o) => { if (o.isLight && o.name.startsWith("world-")) byName[o.name] = o; });
    const own = {}; for (const [n, l] of Object.entries(byName)) own[n] = { i: l.intensity, c: l.color.clone(), g: l.groundColor?.clone(), p: l.position.clone() };
    const MAG = new THREE.Color(0xff2d95), BLU = new THREE.Color(0x3a6bff), AMB = new THREE.Color(0xff9a3c), wash = new THREE.Color(), dir = new THREE.Vector3();
    const P = (window.__party = { batch, spec, i: 0, beat: 27.9,
      step(i, beat, l = i) { P.i = i; P.l = l; P.beat = beat;
        spec.forEach((c, k) => { const pose = poseFor(c, i, beat), b0 = baseFor(c, i); batch.write(k, pose, b0); if (cups[k]) cups[k].visible = stand(c, i) > 0.9; if (cups[k]) cups[k].position.set(0, -0.06, 0.09).applyMatrix4(sk.solveJoints(pose, b0).handR); });
        ball.visible = true;
        if (i <= RF) handAt(i, beat, ball.position);
        else if (i <= LF) { const u = (i - RF) / (LF - RF); handAt(RF, beat, rel); ball.position.set(rel.x + (TGT[0] - rel.x) * u, rel.y + (TGT[1] - rel.y) * u + 4 * 0.55 * u * (1 - u), rel.z + (TGT[2] - rel.z) * u); }
        else if (i < DROP) { ball.position.set(TGT[0], TGT[1] - Math.min(0.12, (i - LF) * 0.04), TGT[2]); }
        else { ball.scale.setScalar(0.45); ball.position.set(IN[0], IN[1] - (i - DROP) * 0.07, IN[2]); ball.visible = ball.position.y > CUP[1] - DEEP + 0.1; } },
      // called at the render call, after the app has set its own light levels for the frame. The level is constant;
      // the colours swap in one frame on each beat (P.l is the whole frame's index, so a blurred frame has one light).
      light() { if (P.l >= ${day}) { for (const n of Object.keys(byName)) byName[n].position.copy(own[n].p); return; }
        const ph = P.l / P.beat, b = Math.floor(ph + 1e-6), env = 0.6, odd = Math.floor(b / 4) % 2; // the wash swaps colour on bar lines only
        const hemi = byName["world-hemisphere"], amb = byName["world-ambient"], sun = byName["world-sun"], fill = byName["world-fill"], cupK = P.l >= IN_CUP[0] && P.l < IN_CUP[1] ? 1 : 0, w = 1 - sm((P.l - OUT[0]) / (OUT[1] - OUT[0]));
        let fd = FILLS[0][1]; for (const [from, d] of FILLS) if (P.l >= from) fd = d;
        const KEY = ${JSON.stringify(key)}; // run: warm key [intensity, height, sideways offset] from the camera side
        const NIGHT = 0.3, mixI = (l, o, v) => (l.intensity = o.i * NIGHT + (v - o.i * NIGHT) * w);
        if (hemi) { mixI(hemi, own["world-hemisphere"], 0.16 + 0.1 * env + cupK * (0.75 + 0.5 * env)); hemi.color.copy(own["world-hemisphere"].c).lerp(wash.setHex(0x7a3cff), w);
          if (hemi.groundColor) hemi.groundColor.copy(own["world-hemisphere"].g).lerp(wash.setHex(0x30102a).lerp(odd ? BLU : MAG, 0.75 * cupK).lerp(AMB, 0.35 * cupK), w); }
        if (amb) mixI(amb, own["world-ambient"], 0.03);
        if (sun) { mixI(sun, own["world-sun"], cupK ? 0.55 + 1.2 * env : KEY[0] * (0.8 + 0.2 * env)); sun.color.copy(own["world-sun"].c).lerp(AMB, w); if (w > 0.5) sun.position.copy(sun.target.position).add(at.set(-fd[0] * 30 + KEY[2] * fd[1], KEY[1], -fd[1] * 30 - KEY[2] * fd[0])); else sun.position.copy(own["world-sun"].p); }
        if (fill) { mixI(fill, own["world-fill"], 0.5 + 1.5 * env); fill.color.copy(own["world-fill"].c).lerp(odd ? BLU : MAG, w); if (w > 0.5) fill.position.copy(fill.target.position).add(dir.set(-fd[0] * 30, 9, -fd[1] * 30)); else fill.position.copy(own["world-fill"].p); } },
    });
    P.step(0, ${BEAT});
  }
`;

// The jet. Film-only copy of the site's passenger jet, built from the same pieces, sizes and colours as JetBody /
// PassengerJet / EngineCore in src/game/world/TravelVehicles.tsx (the site's own jet is baked into the airport's static
// batch when parked and only mounted during a journey). Gear up. Nose is +Z. The shot poses it every frame.
export const JET = `
  { const g = new THREE.Group(); g.name = "film-ksig-jet"; g.visible = false; __qa.scene.add(g);
    // faces turned to the jet's underside are drawn darker by userData.ksU.under: its belly is in its own shade once the sky is light
    const ksU = (g.userData.ksU = { up: { value: new THREE.Vector3(0, 1, 0) }, under: { value: 1 } });
    const shade = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.uKsUp = ksU.up; sh.uniforms.uKsUnder = ksU.under;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\\nvarying vec3 vKsN;").replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\\nvKsN = inverseTransformDirection(transformedNormal, viewMatrix);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\\nvarying vec3 vKsN;\\nuniform vec3 uKsUp;\\nuniform float uKsUnder;").replace("#include <opaque_fragment>", "outgoingLight *= mix(uKsUnder, 1.0, smoothstep(-0.6, -0.1, dot(normalize(vKsN), uKsUp)));\\n#include <opaque_fragment>"); }; return m; };
    const mats = (g.userData.mats = {}), mat = (c) => (mats[c] ??= shade(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, emissive: c, emissiveIntensity: 0 }))); // the shot lights it from the house at night (emissive)
    const sph = new THREE.SphereGeometry(1, 24, 16), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 20);
    const put = (geo, p, s, c, r = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.userData.noPop = true; m.frustumCulled = false; g.add(m); };
    put(sph, [0, 0, 0], [0.65, 0.65, 4], "#ece5cf"); put(sph, [0, 0.28, 2.8], [0.52, 0.32, 0.8], "#527781");
    put(box, [-0.625, 0, -1.7], [0.06, 0.8, 0.65], "#526673"); put(box, [0, 0.2, -2.9], [3.5, 0.12, 1], "#356a67"); put(box, [0, 0.95, -2.8], [0.18, 1.8, 1.5], "#356a67", [-0.25, 0, 0]);
    for (const side of [-1, 1]) { for (const z of [-1.8, -1.1, -0.4, 0.3, 1, 1.7]) put(box, [side * 0.61, 0.15, z], [0.08, 0.2, 0.26], "#476673");
      put(cyl, [side * 2.25, -0.45, 0.05], [0.36, 1.6, 0.36], "#657d7b", [Math.PI / 2, 0, 0]);
      put(cyl, [side * 2.25, -0.45, 0.86], [0.32, 0.02, 0.32], "#476673", [Math.PI / 2, 0, 0]); put(cyl, [side * 2.25, -0.45, -0.53], [0.26, 0.85, 0.26], "#476673", [Math.PI / 2, 0, 0]); }
    put(box, [0, -0.02, -0.2], [8.5, 0.15, 1.6], "#d6d4c5", [0, -0.12, 0]);
    // the underside, seen only as it passes over the lens: panel lines across the belly and along the wing, two gear doors, a red beacon and the campus's warm light from below
    for (let z = -3.4; z <= 3.4; z += 0.4) { const r = 0.65 * Math.sqrt(1 - (z / 4) ** 2); put(box, [0, -r * 0.93, z], [r * 0.9, 0.03, 0.025], "#4a4a48"); }
    for (const x of [-0.42, -0.14, 0.14, 0.42]) put(box, [x, -Math.sqrt(0.65 * 0.65 - x * x) - 0.004, 0], [0.035, 0.02, 5.6], "#4a4a48");
    for (const x of [-0.28, 0.28]) put(box, [x, -Math.sqrt(0.65 * 0.65 - x * x) - 0.008, -0.4], [0.2, 0.02, 1.3], "#8a8676");
    for (let x = -4; x <= 4.01; x += 0.5) if (Math.abs(x) > 0.7) put(box, [x, -0.1, -0.2 + 0.12 * x], [0.02, 0.012, 1.56], "#55554f", [0, -0.12, 0]);
    for (const zz of [-0.55, 0.15]) put(box, [0, -0.1, -0.2 + zz], [8.4, 0.012, 0.02], "#55554f", [0, -0.12, 0]);
    for (const side of [-1, 1]) put(box, [side * 0.95, -0.105, -0.15 + 0.12 * side * 0.95], [0.5, 0.02, 1.1], "#6e6c62", [0, -0.12, 0]);
    const bc = new THREE.Mesh(sph, new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false, fog: false })); bc.name = "film-ksig-beacon"; bc.position.set(0, -0.66, 0.6); bc.scale.setScalar(0.06); bc.userData.noPop = true; bc.frustumCulled = false; g.add(bc);
    const wl = new THREE.PointLight(0xffa25a, 0, 7, 1.6); wl.name = "film-ksig-warm"; wl.position.set(0, -2.4, 0.4); g.add(wl); }
`;
