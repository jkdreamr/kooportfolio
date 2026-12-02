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
    const hall = box(16.0, 18.0, 0.45, 3.1, 12.5, 18.0, new THREE.MeshBasicMaterial({ color: 0x020203, side: THREE.BackSide }));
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
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, emissive: c, emissiveIntensity: 0.22 });
    const box = (x0, x1, y0, y1, z0, z1, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = false; b.receiveShadow = false; root.add(b); };
    const wall = mat(0xd9ccb0);
    box(-19.4, 18, H, H + 0.3, -21.4, 22.6, mat(0xb9a98a)); // ceiling
    box(17.45, 17.8, -0.5, H, -21.4, 22.6, wall); // right side
    box(-19.4, 18, -0.5, H, 22.3, 22.6, wall); // front
    box(-19.4, -19.05, -0.5, H, -21.4, 22.6, wall); // behind the left wall, shows only above it
    box(-19.4, 18, -0.5, H, -21.4, -21.05, wall); // behind the back wall, shows only above it
    window.__ksig = Object.assign(window.__ksig ?? { beat: -1, half: -1 }, { exp: __qa.gl.toneMappingExposure, H });
    // Light ramp across the join: a black card just in front of the lens whose opacity is 1 - __ksig.k
    // (renderer exposure had no visible effect in this scene, so the ramp is done with the card).
    const card = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    card.renderOrder = 1e6; card.frustumCulled = false; card.visible = false; __qa.scene.add(card);
    const gl = __qa.gl, draw = gl.render.bind(gl), P = new THREE.Vector3(), D = new THREE.Vector3();
    gl.render = (sc, cm) => { const c = window.__film.cam, k = window.__ksig.k;
      if (c && k != null && k < 0.999 && cm === __qa.camera) { P.fromArray(c.pos); D.fromArray(c.target).sub(P).normalize(); card.position.copy(P).addScaledVector(D, 0.3); card.lookAt(P); card.material.opacity = 1 - k; card.visible = true; } else card.visible = false;
      return draw(sc, cm); };
  }
`;
