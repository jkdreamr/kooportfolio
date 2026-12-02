// Film-only corrections to the live three.js scene for the `reveal` shots (owner: "Even though on website it's not
// like that we can do some edits like that for the video"). Each export is the source of a page-side function that a
// shot's setup installs; nothing under src/ changes and the site is unaffected. THREE is not a global in the app, so
// new objects are made from the constructors of objects already in the scene.
//
// 1. __roomShell(bakedName): the house rooms are cutaways (floor, a back wall and a left wall over a dark void). This
//    closes the room for the camera: the missing right and front walls, the left wall raised to the back wall's height
//    and a ceiling, cloned from the room's own (hidden, pre-bake) wall and floor boxes so they carry the room's
//    materials. They cast no shadow, so the room's light is unchanged.
// 2. __padGlow(): the Beat Lab pads have a glow disc that the site switches on for the lit pad, but it sits just under
//    the raised cap and is the cap's own colour, so nothing shows. This lifts it above the cap, brightens it, fades it
//    over the beat, lights the cap and its ring, and adds a soft pool of the pad's colour on the stage.
//    It also lowers the ball so it touches the pad when it lands (on the site it stops 0.3 m short).
// 3. __brassKnob(): the kitchen door's knob is a 117-vertex matt ball baked into the house. This puts a smooth,
//    polished brass knob over it, with a neck, a round rose and a keyhole plate on the door.
export const installFixes = `
window.__roomShell = (bakedName) => {
  if (window.__shell) return window.__shell.length;
  const root = __qa.scene.getObjectByName(bakedName).parent, V = __qa.camera.position.constructor, v = new V();
  const boxOf = (o) => { const p = o.geometry.attributes.position, b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); [v.x, v.y, v.z].forEach((c, k) => { b.min[k] = Math.min(b.min[k], c); b.max[k] = Math.max(b.max[k], c); }); }
    return b; };
  const boxes = []; root.traverse((o) => { if (o.isMesh && o.geometry.attributes.position.count === 24) boxes.push({ o, b: boxOf(o) }); });
  const size = (b, k) => b.max[k] - b.min[k];
  const back = boxes.find(({ b }) => size(b, 0) > 30 && size(b, 2) < 1 && size(b, 1) > 4);
  const left = boxes.find(({ b }) => size(b, 2) > 30 && size(b, 0) < 1 && size(b, 1) > 4);
  if (!back || !left) throw new Error("room shell: walls not found in " + bakedName);
  const M = back.o.matrixWorld.constructor, top = back.b.max[1], th = size(back.b, 2);
  const X0 = left.b.min[0], X1 = back.b.max[0], Z0 = back.b.min[2], Z1 = left.b.max[2];
  // a copy of box \`src\` moved and stretched to fill the world box [min, max]
  const fill = (src, min, max, tint) => {
    const m = new src.o.constructor(src.o.geometry, src.o.material.clone()); if (tint) m.material.color.multiplyScalar(tint);
    m.visible = true; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
    const c0 = src.b.min.map((a, k) => (a + src.b.max[k]) / 2), c1 = min.map((a, k) => (a + max[k]) / 2), s = min.map((a, k) => (max[k] - a) / size(src.b, k));
    m.matrix.copy(new M().makeTranslation(c1[0], c1[1], c1[2]).multiply(new M().makeScale(s[0], s[1], s[2])).multiply(new M().makeTranslation(-c0[0], -c0[1], -c0[2])).multiply(src.o.matrixWorld));
    m.name = "film-room-shell"; __qa.scene.add(m); return m;
  };
  window.__shell = [
    fill(left, [X1 - th, 0, Z0], [X1, top, Z1]),                    // right wall
    fill(back, [X0, 0, Z1 - th], [X1, top, Z1]),                    // front wall
    fill(left, [X0, left.b.max[1], Z0], [X0 + th, top, Z1]),        // the left wall, up to the back wall's height
    fill(back, [X0 - 0.3, top, Z0 - 0.3], [X1 + 0.3, top + 0.3, Z1 + 0.3], 0.92), // ceiling
  ];
  // the ceiling faces away from the room's lights, so it carries its own soft light instead of going black
  const ceil = window.__shell[3].material; ceil.emissive.copy(ceil.color); ceil.emissiveIntensity = 0.45;
  return window.__shell.length;
};
window.__padGlow = (beats) => {
  const q = __qa.games.music, s = q.state();
  if (!window.__pads) {
    const pads = []; __qa.scene.traverse((o) => { if (o.isMesh && o.geometry.type === "CircleGeometry" && Math.abs(o.geometry.parameters.radius - 0.59) < 1e-3) pads.push(o); });
    if (pads.length !== 4) throw new Error("pad glow: " + pads.length + " pads");
    window.__pads = pads.map((disc) => {
      const meshes = (g) => { const a = []; g.traverse((m) => { if (m.isMesh) a.push(m); }); return a; };
      const cap = meshes(disc.parent.children[1]), ring = meshes(disc.parent.children[2]);
      for (const m of [...cap, ...ring]) m.material = m.material.clone();
      const tint = disc.material.color.clone();
      disc.material = disc.material.clone(); disc.material.transparent = true; disc.material.depthWrite = false; disc.material.color.lerp(disc.material.color.clone().setRGB(1, 1, 1), 0.8);
      const pool = new disc.constructor(disc.geometry, disc.material.clone()); pool.rotation.copy(disc.rotation); pool.material.color.copy(tint); pool.material.color.lerp(pool.material.color.clone().setRGB(1, 1, 1), 0.25); pool.scale.setScalar(3.2); pool.position.y = 0.012; pool.renderOrder = 1; disc.parent.add(pool);
      return { disc, pool, cap, ring, tint };
    }).sort((a, b) => a.disc.parent.position.x - b.disc.parent.position.x); // pad n is lit during beat n of the bar
    // Contact fix: at the bottom of its bounce the site's ball stops short of the pad (centre 1.35 over a cap whose
    // raised top is at 0.85). Lower the ball inside its own group so its underside meets the cap on each landing.
    const stage = window.__pads[0].disc.parent.parent, V = __qa.camera.position.constructor;
    const ball = stage.parent.children.map((g) => { const a = []; g.traverse((m) => { if (m.isMesh) a.push(m); }); return a; }).find((a) => a.length === 1 && /Sphere|Icosahedron/.test(a[0].geometry.type));
    if (!ball) throw new Error("pad glow: ball not found");
    ball[0].geometry.computeBoundingSphere();
    const r = ball[0].geometry.boundingSphere.radius * new V().setFromMatrixScale(ball[0].matrixWorld).y;
    window.__ballDrop = 1.35 - r - (0.4 + 0.33 + 0.1 * 1.22); ball[0].position.y -= window.__ballDrop;
  }
  // \`beats\` is the film time of the frame about to be drawn, in beats from the first landing: pad n is hit on beat n.
  const x = beats % 1, lit = Math.floor(beats + 1e-6) % 4;
  const glow = Math.max(0, 1 - x * 1.5) ** 1.5; // full on the landing, gone two thirds of a beat later
  for (const p of window.__pads) {
    const k = window.__pads.indexOf(p) === lit ? glow : 0;
    p.disc.position.y = 0.475; p.disc.material.opacity = k;
    p.pool.visible = k > 0.01; p.pool.material.opacity = 0.75 * k;
    for (const m of p.cap) { m.material.emissive.copy(p.tint).lerp(m.material.emissive.clone().setRGB(1, 1, 1), 0.1); m.material.emissiveIntensity = 1.3 * k; }
    for (const m of p.ring) { m.material.emissive.setRGB(1, 1, 1); m.material.emissiveIntensity = 2 * k; }
  }
};
window.__brassKnob = () => {
  if (window.__knobFix) return true;
  const V = __qa.camera.position.constructor, v = new V(), C = [-10.4255, 1.68, -7.685];
  let src = null, cyl = null, box = null;
  __qa.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (!cyl && o.geometry.type === "CylinderGeometry") cyl = o.geometry.constructor;
    if (!box && o.geometry.type === "BoxGeometry") box = o.geometry.constructor;
    if (o.geometry.type === "SphereGeometry" && v.setFromMatrixPosition(o.matrixWorld).distanceTo(new V(C[0], C[1], C[2])) < 0.08) src = o;
  });
  if (!src || !cyl || !box) throw new Error("brass knob: source not found");
  const mat = (hex, rough, metal) => { const m = src.material.clone(); m.color.set(hex); m.roughness = rough; m.metalness = metal; m.flatShading = false; m.vertexColors = false; m.needsUpdate = true; return m; };
  const brass = mat("#d9a441", 0.18, 0.25), dark = mat("#9a7226", 0.35, 0.25), hole = mat("#17110a", 0.9, 0);
  const add = (geo, m, at, scale, rot) => { const o = new src.constructor(geo, m); o.position.set(at[0], at[1], at[2]); if (scale) o.scale.set(scale[0], scale[1], scale[2]); if (rot) o.rotation.x = rot; o.castShadow = true; o.receiveShadow = true; o.name = "film-brass-knob"; __qa.scene.add(o); return o; };
  const s = new V().setFromMatrixScale(src.matrixWorld), r = src.geometry.parameters.radius, door = C[2] - r * s.z; // the door's face
  const Sphere = src.geometry.constructor, R = r * s.x;
  window.__knobFix = [
    add(new Sphere(r * 1.03, 48, 32), brass, C, [s.x, s.y, s.z]),                                        // the knob, same size and place
    add(new cyl(R * 0.42, R * 0.5, 0.05, 32), brass, [C[0], C[1], door + 0.025], null, Math.PI / 2),          // neck
    add(new cyl(R * 0.95, R * 1.02, 0.012, 48), dark, [C[0], C[1], door + 0.006], null, Math.PI / 2),         // rose
    add(new box(R * 0.9, R * 2.0, 0.008), dark, [C[0], C[1] - R * 2.1, door + 0.004]),                        // keyhole plate
    add(new cyl(R * 0.17, R * 0.17, 0.006, 24), hole, [C[0], C[1] - R * 1.95, door + 0.0085], null, Math.PI / 2), // keyhole
    add(new box(R * 0.13, R * 0.5, 0.006), hole, [C[0], C[1] - R * 2.25, door + 0.0085]),
  ];
  return true;
};`;
