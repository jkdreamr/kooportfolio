// Ring 1 (film/TREATMENT.md "Ring chain"), film-only prop: the site's page as a real sheet of paper in three.js, the
// counter of an "o" torn into petals that burst toward the lens and curl back over the letter, and a real camera that
// flies straight through the hole. The page picture is a still of the site's own page (film/shots/o12.mjs frame 0).
// Driven per frame by film/harness/render-prop.mjs: __ring.init({ w, h, page, seed, petals, depth }) then
// __ring.frame({ cam: { pos, target, fov }, open, plate }) -> PNG data URL.
//   grow: the hole and its petals scaled about the counter's centre (the tear spreading into the letter), 1 = the counter.
//   shift: the plate slid by this much of the frame (to hold its subject in the hole while the hole is small).
//   zoom: (depth 0 only) the plate drawn at this scale about its shifted centre, 1 = as rendered.
//         Drawn small, its top and bottom melt into its sky.
//   scraps: [{ pos, rot: [x, y, z] rad, s }] loose bits of paper, placed as given.
//   seed: a point inside the letter's counter (0..1 of the page).   open: 0 sealed .. 1 petals folded right back.
//   depth: 0 = the plate is the world at infinity (fills the lens); > 0 = the plate hangs that far behind the page.
import * as THREE from "three";
const PW = 16, PH = 9; // the page, world units; the counter's centre is the origin, the page faces +z
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const rnd = (a) => { const s = Math.sin(a * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const R = (window.__ring = {});
R.init = async (o) => {
  const gl = (R.gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
  gl.setPixelRatio(1); gl.setSize(o.w, o.h); gl.outputColorSpace = THREE.LinearSRGBColorSpace; document.body.appendChild(gl.domElement);
  const scene = (R.scene = new THREE.Scene()), cam = (R.cam = new THREE.PerspectiveCamera(30, o.w / o.h, 0.002, 500));
  // the page still, and the counter found on it: the light pixels connected to the seed
  const pg = await img(o.page), mw = 1920, mh = 1080, c = new OffscreenCanvas(mw, mh), g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(pg, 0, 0, mw, mh);
  const d = g.getImageData(0, 0, mw, mh).data, m = new Uint8Array(mw * mh), st = [Math.round(o.seed[0] * mw) + Math.round(o.seed[1] * mh) * mw];
  let ink = 255, x0 = mw, x1 = 0, y0 = mh, y1 = 0;
  for (let i = 0; i < mw * mh; i++) ink = Math.min(ink, d[i * 4]);
  while (st.length) {
    const i = st.pop(); if (m[i] || d[i * 4] < ink + 100) continue; m[i] = 1;
    const x = i % mw, y = (i / mw) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    if (x > 0) st.push(i - 1); if (x < mw - 1) st.push(i + 1); if (y > 0) st.push(i - mw); if (y < mh - 1) st.push(i + mw);
  }
  if (x1 - x0 > mw / 3) throw new Error("ring1: the seed is not inside a closed letter");
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, k = PW / mw; // page px -> world: X = (x - cx) k, Y = (cy - y) k
  R.info = { counter: [x0 / mw, y0 / mh, (x1 + 1) / mw, (y1 + 1) / mh], centre: [cx / mw, cy / mh], size: [(x1 - x0 + 1) * k, (y1 - y0 + 1) * k] };
  const md = new Uint8Array(mw * mh * 4); for (let i = 0; i < mw * mh; i++) md[i * 4] = md[i * 4 + 3] = m[i] * 255;
  const mask = new THREE.DataTexture(md, mw, mh); mask.flipY = false; mask.minFilter = mask.magFilter = THREE.LinearFilter; mask.needsUpdate = true;
  const tex = new THREE.Texture(pg); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.anisotropy = 16; tex.needsUpdate = true;
  const uvOf = "vec2 uvOf(vec2 p){ return vec2(p.x / 16.0 + C.x, C.y - p.y / 16.0 * (16.0 / 9.0)); }";
  // the page graded to the film's paper colour (film/RINGS.md: #F4F1EA), its grain flattened so a join frame is exact
  const inkL = ink / 255, grade = `vec3 grade(vec3 t){ return mix(vec3(${(inkL).toFixed(4)}) , vec3(244.0, 241.0, 234.0) / 255.0, clamp((t.r - ${inkL.toFixed(4)}) / (0.9 - ${inkL.toFixed(4)}), 0.0, 1.0)); }`;
  // paper: grain that sticks to the sheet (three sizes, each fading out below a pixel so it never shimmers), long fibres,
  // and a soft vignette in the lens
  const paper = `uniform vec2 res;
    float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
    float oct(vec2 p, float cell, float px){ return (vn(p / cell) - 0.5) * clamp(cell / px - 0.6, 0.0, 1.0); }
    float grain(vec2 p, float px){ return 0.05 * oct(p, 0.035, px) + 0.04 * oct(p * vec2(1.0, 4.0) + 7.3, 0.05, px) + 0.04 * oct(p + 3.1, 0.012, px) + 0.03 * oct(p * vec2(5.0, 1.0) + 1.7, 0.02, px) + 0.015 * oct(p + 9.0, 0.4, px); }
    float vig(){ vec2 q = gl_FragCoord.xy / res - 0.5; return 1.0 - 0.2 * smoothstep(0.3, 0.75, length(q * vec2(1.0, 0.8))); }`;
  const U = (R.U = { res: { value: new THREE.Vector2(o.w, o.h) },  page: { value: tex }, mask: { value: mask }, C: { value: new THREE.Vector2(cx / mw, cy / mh) }, open: { value: 0 }, grow: { value: 1 }, rad: { value: (Math.max(x1 - x0, y1 - y0) * k) / 2 } });
  // the page: three times the frame each way (white paper beyond the still), a hole where the counter was, and the
  // petals' shadow round the hole
  const page = new THREE.Mesh(new THREE.PlaneGeometry(PW * 3, PH * 3), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: "varying vec2 P; void main(){ P = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    extensions: { derivatives: true },
    fragmentShader: `uniform sampler2D page, mask; uniform vec2 C; uniform float open, rad, grow; varying vec2 P; ${uvOf} ${grade} ${paper}
      void main(){ vec2 uv = uvOf(P); bool in01 = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0;
        vec2 um = C + (uv - C) / grow; // the tear spreads: the hole is the counter's own shape, grown
        float px = fwidth(P.x), rag = 0.0035 * (vn(P * 55.0) - 0.5) + 0.0025 * (vn(P * 190.0) - 0.5); // a torn rim, not a cut one
        float mk = min(texture2D(mask, um).r, texture2D(mask, um + rag * vec2(1.0, 1.78)).r); // ragged inward only: the petals' roots cover the rest, so no slivers of the world show round the rim
        if (open > 0.0 && mk > 0.5) discard;
        vec3 c = grade(in01 ? texture2D(page, uv).rgb : vec3(1.0));
        c *= 1.0 + grain(P, px);
        if (open > 0.0) c = mix(c, vec3(0.97, 0.96, 0.93), smoothstep(0.5 - 0.3 / grow, 0.5, mk) * 0.85); // the torn rim shows the white core of the sheet
        float r = length((P - vec2(0.0, -0.06 * rad * grow)) / vec2(0.75, 1.0)) / (rad * grow);
        c *= 1.0 - min(1.0, open * 2.5) * (0.22 * smoothstep(2.3, 1.0, r) + 0.2 * smoothstep(1.35, 1.0, r)); // soft shadow of the lifted paper, darkest where it touches
        gl_FragColor = vec4(c * vig(), 1.0); }`,
  }));
  scene.add(page);
  // the plate: the world behind the page
  U.plate = { value: null };
  const far = (R.far = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { plate: U.plate, full: { value: o.depth ? 0 : 1 }, k: { value: 1 }, fe: { value: 0 }, shift: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: "uniform float full; varying vec2 v; void main(){ v = uv; gl_Position = full > 0.5 ? vec4(position.xy, 0.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D plate; uniform float k, fe; uniform vec2 shift; varying vec2 v; void main(){ vec2 q = (vec2(v.x, 1.0 - v.y) - 0.5) * k + 0.5 + shift, u = clamp(q, 0.001, 0.999); if (q.y < 0.0 || q.y > 1.0) u.x = 0.004; vec3 c = texture2D(plate, u).rgb; if (fe > 0.0) c = mix(texture2D(plate, vec2(0.004, u.y)).rgb, c, smoothstep(0.0, fe, q.y) * smoothstep(0.0, fe, 1.0 - q.y)); gl_FragColor = vec4(c, 1.0); }" /* beyond the plate: its edge pixels (above and below it, its corner's sky), so the hole never shows nothing */,
  })));
  far.renderOrder = -1; far.frustumCulled = false;
  if (o.depth) { const hh = o.depth * Math.tan((o.fov * Math.PI) / 360); far.scale.set(hh * (o.w / o.h) * 3, hh * 3, 1); far.material.uniforms.k = { value: 3 }; far.position.z = -o.depth; }
  scene.add(far);
  // the petals: the counter cut into wedges from its centre, each hinged on the letter's inner edge
  const n = o.petals ?? 6, NT = 28, NS = 22, rim = (a) => { // the counter's edge along a ray from its centre, world units
    let r = 0; const dx = Math.cos(a), dy = -Math.sin(a);
    while (r < mw) { const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r); if (x < 0 || y < 0 || x >= mw || y >= mh || !m[y * mw + x]) break; r += 0.5; }
    return r * k;
  };
  const cuts = []; for (let i = 0; i < n; i++) cuts.push(((i + 0.5 + (rnd(i + 3) - 0.5) * 0.5) / n) * Math.PI * 2 + 0.4);
  R.petals = [];
  for (let i = 0; i < n; i++) {
    const a0 = cuts[i], a1 = i + 1 < n ? cuts[i + 1] : cuts[0] + Math.PI * 2, geo = new THREE.BufferGeometry();
    const pos = new Float32Array((NT + 1) * (NS + 1) * 3), flat = new Float32Array((NT + 1) * (NS + 1) * 2), edge = new Float32Array((NT + 1) * (NS + 1)), along = new Float32Array((NT + 1) * (NS + 1)), idx = [], rays = [];
    for (let t = 0; t <= NT; t++) {
      const a = a0 + ((a1 - a0) * t) / NT, r = rim(a); rays.push({ a, r });
      for (let s = 0; s <= NS; s++) { const q = t * (NS + 1) + s, f = 1 - s / NS; flat[q * 2] = Math.cos(a) * r * f; flat[q * 2 + 1] = Math.sin(a) * r * f; edge[q] = Math.min(t, NT - t) / NT; along[q] = f; }
    }
    for (let t = 0; t < NT; t++) for (let s = 0; s < NS; s++) { const q = t * (NS + 1) + s; idx.push(q, q + NS + 1, q + 1, q + 1, q + NS + 1, q + NS + 2); }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("flatP", new THREE.BufferAttribute(flat, 2)); geo.setAttribute("edge", new THREE.BufferAttribute(edge, 1)); geo.setAttribute("along", new THREE.BufferAttribute(along, 1)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: "uniform float grow; attribute vec2 flatP; attribute float edge, along; varying vec2 F; varying float E, A; varying vec3 W; void main(){ F = flatP; E = edge; A = along; W = position * grow; gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0); }",
      fragmentShader: `uniform sampler2D page; uniform vec2 C; uniform float open, grow; varying vec2 F; varying float E, A; varying vec3 W; ${uvOf} ${grade} ${paper}
        float h(vec2 p){ return h1(p); }
        void main(){ // torn sides: fibres of paper left along each tear
          float rr = length(F), hair = step(0.72, h(vec2(floor(rr * 420.0), 3.0))); // single fibres reach out past the ragged edge
          float fib = mix(0.012 + 0.035 * vn(F * 60.0) + 0.02 * vn(F * 240.0), 0.003, hair * step(0.3, vn(F * 25.0))) * (1.0 - smoothstep(0.55, 0.9, A)); // the tears close up toward the root, where the petal is still the page
          if (open > 0.0 && E < fib) discard;
          vec3 n = normalize(cross(dFdx(W), dFdy(W))), V = normalize(cameraPosition - W); if (dot(n, V) < 0.0) n = -n; // the side we see
          float l = max(0.0, dot(n, normalize(vec3(-0.45, 0.55, 0.7)))), lift = min(1.0, open * 4.0);
          // the face carries what was printed there (the letter's ink, once the tear has spread into it); the back is bare paper
          float px = fwidth(F.x) * grow;
          vec3 c = gl_FrontFacing ? grade(texture2D(page, uvOf(F * grow)).rgb) * (1.0 + grain(F * grow, px))
            : grade(vec3(1.0)) * vec3(0.87, 0.85, 0.81) * (1.0 + 2.2 * grain(F * grow * 1.7 + 4.0, px) + 0.1 * (vn(F * grow * vec2(9.0, 160.0)) - 0.5) * clamp(0.02 / px - 0.6, 0.0, 1.0)); // the back: darker, raw, fibrous
          c *= mix(1.0, 0.42 + 0.72 * l, lift); // one key light, so the bend along the petal shades from root to tip
          // the backs face the hole: they take the sky's colour (warm from below, cool from above) and a warm glancing edge
          if (!gl_FrontFacing) c = c * mix(vec3(1.0), mix(vec3(1.14, 0.9, 0.8), vec3(0.82, 0.87, 1.04), 0.5 + 0.5 * n.y), lift) + lift * vec3(1.0, 0.72, 0.55) * 0.3 * pow(1.0 - abs(dot(n, V)), 2.0);
          if (open > 0.0 && E < fib + 0.03) c = mix(c, vec3(0.98, 0.97, 0.95), 0.6 * (1.0 - smoothstep(fib, fib + 0.03, E)));
          gl_FragColor = vec4(c * vig(), 1.0); }`,
    }));
    mesh.frustumCulled = false; scene.add(mesh);
    R.petals.push({ mesh, rays, NT, NS, max: (100 + 35 * rnd(i + 11)) * (Math.PI / 180), lag: 0.75 + 0.5 * rnd(i + 23), curl: 2.2 + 1.4 * rnd(i + 31), cup: 0.25 * (rnd(i + 41) - 0.3) });
  }
  // loose scraps torn out with the burst: small ragged bits of the same paper
  R.scraps = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.CircleGeometry(1, 7), q = g.attributes.position;
    for (let j = 1; j < q.count; j++) { const r = 0.55 + 0.6 * rnd(i * 13 + j); q.setXYZ(j, q.getX(j) * r, q.getY(j) * r * 0.7, 0.12 * (rnd(i * 7 + j * 3) - 0.5)); }
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: "varying vec3 W; varying vec2 F; void main(){ F = position.xy; W = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0); }",
      fragmentShader: `varying vec3 W; varying vec2 F; ${grade} ${paper}
        void main(){ vec3 n = normalize(cross(dFdx(W), dFdy(W))); float l = abs(dot(n, normalize(vec3(-0.35, 0.5, 0.8))));
          vec3 c = grade(vec3(1.0)) * (gl_FrontFacing ? vec3(1.0) : vec3(0.87, 0.85, 0.81)) * (0.5 + 0.5 * l) * (1.0 + 0.2 * (vn(F * 9.0) - 0.5));
          gl_FragColor = vec4(c * vig(), 1.0); }`,
    }));
    mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); R.scraps.push(mesh);
  }
  R.plateTex = new THREE.Texture(); R.plateTex.colorSpace = THREE.NoColorSpace; R.plateTex.flipY = false; R.plateTex.minFilter = THREE.LinearFilter; R.plateTex.generateMipmaps = false; U.plate.value = R.plateTex;
  return R.info;
};
// one petal bent to "open": it folds about a straight hinge (the chord across its wedge at the letter's inner edge),
// a fold at the hinge, then a curl that tightens to the tip, cupped a little across; the paper between the chord and the letter stays on the page
const bend = (p, open) => {
  const A = p.mesh.geometry.attributes.position, a = A.array, F = p.mesh.geometry.attributes.flatP.array, { NT, NS } = p, o = Math.min(1.25, Math.pow(Math.max(0, open), p.lag)), total = p.max * o;
  if (p.H == null) { const am = (p.rays[0].a + p.rays[NT].a) / 2; p.m = [Math.cos(am), Math.sin(am)]; p.H = Math.min(...p.rays.map((r) => r.r * Math.cos(r.a - am))) * 0.97; }
  const [mx, my] = p.m, H = p.H, L = H * 1.15, K = 24, tab = [[0, 0]]; // tab[i]: where a point i/K of L down the petal ends up (along the hinge normal, off the page)
  for (let i = 0, u = 0, z = 0; i < K * 2; i++) { const f = (i + 0.5) / K, phi = total * (0.4 * ((1 - Math.exp(-f / 0.15)) / (1 - Math.exp(-1 / 0.15))) + 0.6 * f) + p.curl * o * f * f; u += (Math.cos(phi) * L) / K; z += (Math.sin(phi) * L) / K; tab.push([u, z]); }
  for (let q = 0; q < F.length / 2; q++) {
    const x = F[q * 2], y = F[q * 2 + 1], d = H - (x * mx + y * my);
    if (d <= 0) { a[q * 3] = x; a[q * 3 + 1] = y; a[q * 3 + 2] = 0.0005; continue; }
    const g = Math.min(K * 2 - 1e-6, (d / L) * K), i = Math.floor(g), w = g - i, u = tab[i][0] + (tab[i + 1][0] - tab[i][0]) * w, z = tab[i][1] + (tab[i + 1][1] - tab[i][1]) * w;
    const sd = (-x * my + y * mx) / H; // across the petal: it cups a little as it lifts
    a[q * 3] = x + mx * (d - u); a[q * 3 + 1] = y + my * (d - u); a[q * 3 + 2] = Math.max(0, z) + 0.0005 + p.cup * o * H * sd * sd * Math.min(1, d / L);
  }
  A.needsUpdate = true;
};
R.frame = async (f) => {
  const { cam, gl, scene } = R;
  if (f.plate && f.plate !== R.plateSrc) { R.plateTex.image = await img(f.plate); R.plateTex.needsUpdate = true; R.plateSrc = f.plate; }
  cam.fov = f.cam.fov; cam.position.fromArray(f.cam.pos); cam.up.set(0, 1, 0); cam.lookAt(...f.cam.target); cam.updateProjectionMatrix();
  R.far.material.uniforms.shift.value.set(...(f.shift ?? [0, 0])); if (f.zoom) { R.far.material.uniforms.k.value = 1 / f.zoom; R.far.material.uniforms.fe.value = 0.3 * (1 - f.zoom); } R.U.open.value = f.open; R.U.grow.value = f.grow ?? 1; for (const p of R.petals) bend(p, f.open);
  R.scraps.forEach((m, i) => { const c = f.scraps?.[i]; m.visible = !!c; if (c) { m.position.fromArray(c.pos); m.rotation.set(...c.rot); m.scale.setScalar(c.s); } });
  gl.render(scene, cam);
  return gl.domElement.toDataURL("image/png").slice(22);
};
