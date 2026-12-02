// Ring 1 (film/TREATMENT.md "Ring chain"), film-only prop: the site's page as a real sheet of paper in three.js, the
// counter of an "o" torn into petals that burst toward the lens and curl back over the letter, and a real camera that
// flies straight through the hole. The page picture is a still of the site's own page (film/shots/o12.mjs frame 0).
// Driven per frame by film/harness/render-prop.mjs: __ring.init({ w, h, page, seed, petals, depth }) then
// __ring.frame({ cam: { pos, target, fov }, open, plate }) -> PNG data URL.
//   grow: the hole and its petals scaled about the counter's centre (the tear spreading into the letter), 1 = the counter.
//   shift: the plate slid by this much of the frame (to hold its subject in the hole while the hole is small).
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
  const U = (R.U = { page: { value: tex }, mask: { value: mask }, C: { value: new THREE.Vector2(cx / mw, cy / mh) }, open: { value: 0 }, grow: { value: 1 }, rad: { value: (Math.max(x1 - x0, y1 - y0) * k) / 2 } });
  // the page: three times the frame each way (white paper beyond the still), a hole where the counter was, and the
  // petals' shadow round the hole
  const page = new THREE.Mesh(new THREE.PlaneGeometry(PW * 3, PH * 3), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: "varying vec2 P; void main(){ P = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D page, mask; uniform vec2 C; uniform float open, rad, grow; varying vec2 P; ${uvOf} ${grade}
      void main(){ vec2 uv = uvOf(P); bool in01 = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0;
        vec2 um = C + (uv - C) / grow; // the tear spreads: the hole is the counter's own shape, grown
        if (open > 0.0 && texture2D(mask, um).r > 0.5) discard;
        vec3 c = grade(in01 ? texture2D(page, uv).rgb : vec3(1.0));
        float r = length((P - vec2(0.0, -0.06 * rad * grow)) / vec2(0.75, 1.0)) / (rad * grow);
        c *= 1.0 - 0.3 * min(1.0, open * 1.6) * smoothstep(1.9, 1.0, r);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  scene.add(page);
  // the plate: the world behind the page
  U.plate = { value: null };
  const far = (R.far = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { plate: U.plate, full: { value: o.depth ? 0 : 1 }, k: { value: 1 }, shift: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: "uniform float full; varying vec2 v; void main(){ v = uv; gl_Position = full > 0.5 ? vec4(position.xy, 0.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D plate; uniform float k; uniform vec2 shift; varying vec2 v; void main(){ vec2 u = clamp((vec2(v.x, 1.0 - v.y) - 0.5) * k + 0.5 + shift, 0.001, 0.999); gl_FragColor = vec4(texture2D(plate, u).rgb, 1.0); }" /* beyond the plate: its edge pixels, so the hole never shows nothing */,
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
    const pos = new Float32Array((NT + 1) * (NS + 1) * 3), flat = new Float32Array((NT + 1) * (NS + 1) * 2), edge = new Float32Array((NT + 1) * (NS + 1)), idx = [], rays = [];
    for (let t = 0; t <= NT; t++) {
      const a = a0 + ((a1 - a0) * t) / NT, r = rim(a); rays.push({ a, r });
      for (let s = 0; s <= NS; s++) { const q = t * (NS + 1) + s, f = 1 - s / NS; flat[q * 2] = Math.cos(a) * r * f; flat[q * 2 + 1] = Math.sin(a) * r * f; edge[q] = Math.min(t, NT - t) / NT; }
    }
    for (let t = 0; t < NT; t++) for (let s = 0; s < NS; s++) { const q = t * (NS + 1) + s; idx.push(q, q + NS + 1, q + 1, q + 1, q + NS + 1, q + NS + 2); }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("flatP", new THREE.BufferAttribute(flat, 2)); geo.setAttribute("edge", new THREE.BufferAttribute(edge, 1)); geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide, extensions: { derivatives: true },
      vertexShader: "uniform float grow; attribute vec2 flatP; attribute float edge; varying vec2 F; varying float E; varying vec3 W; void main(){ F = flatP; E = edge; W = position * grow; gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0); }",
      fragmentShader: `uniform sampler2D page; uniform vec2 C; uniform float open, grow; varying vec2 F; varying float E; varying vec3 W; ${uvOf} ${grade}
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){ // torn sides: fibres of paper left along each tear
          float fib = 0.012 + 0.03 * h(floor(F * 260.0)) + 0.02 * h(floor(F * 70.0));
          if (open > 0.0 && E < fib) discard;
          vec3 n = normalize(cross(dFdx(W), dFdy(W))); float l = abs(dot(n, normalize(vec3(-0.35, 0.5, 0.8))));
          // the face carries what was printed there (the letter's ink, once the tear has spread into it); the back is bare paper
          vec3 c = gl_FrontFacing ? grade(texture2D(page, uvOf(F * grow)).rgb) : grade(vec3(1.0)) * vec3(0.95, 0.94, 0.92);
          c *= mix(1.0, 0.62 + 0.38 * l, min(1.0, open * 4.0));
          if (open > 0.0 && E < fib + 0.02) c = mix(c, vec3(1.0), 0.4);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    mesh.frustumCulled = false; scene.add(mesh);
    R.petals.push({ mesh, rays, NT, NS, max: (150 + 40 * rnd(i + 11)) * (Math.PI / 180), lag: 0.75 + 0.5 * rnd(i + 23) });
  }
  R.plateTex = new THREE.Texture(); R.plateTex.colorSpace = THREE.NoColorSpace; R.plateTex.flipY = false; R.plateTex.minFilter = THREE.LinearFilter; R.plateTex.generateMipmaps = false; U.plate.value = R.plateTex;
  return R.info;
};
// one petal bent to "open": it folds about a straight hinge (the chord across its wedge at the letter's inner edge),
// turning up sharply there and curling on to its tip; the paper between the chord and the letter stays on the page
const bend = (p, open) => {
  const A = p.mesh.geometry.attributes.position, a = A.array, F = p.mesh.geometry.attributes.flatP.array, { NT, NS } = p, o = Math.min(1, Math.pow(open, p.lag)), total = p.max * o;
  if (p.H == null) { const am = (p.rays[0].a + p.rays[NT].a) / 2; p.m = [Math.cos(am), Math.sin(am)]; p.H = Math.min(...p.rays.map((r) => r.r * Math.cos(r.a - am))) * 0.97; }
  const [mx, my] = p.m, H = p.H, L = H * 1.15, K = 24, tab = [[0, 0]]; // tab[i]: where a point i/K of L down the petal ends up (along the hinge normal, off the page)
  for (let i = 0, u = 0, z = 0; i < K * 2; i++) { const f = (i + 0.5) / K, phi = total * ((1 - Math.exp(-f / 0.2)) / (1 - Math.exp(-1 / 0.2))) + 0.9 * o * f; u += (Math.cos(phi) * L) / K; z += (Math.sin(phi) * L) / K; tab.push([u, z]); }
  for (let q = 0; q < F.length / 2; q++) {
    const x = F[q * 2], y = F[q * 2 + 1], d = H - (x * mx + y * my);
    if (d <= 0) { a[q * 3] = x; a[q * 3 + 1] = y; a[q * 3 + 2] = 0.0005; continue; }
    const g = Math.min(K * 2 - 1e-6, (d / L) * K), i = Math.floor(g), w = g - i, u = tab[i][0] + (tab[i + 1][0] - tab[i][0]) * w, z = tab[i][1] + (tab[i + 1][1] - tab[i][1]) * w;
    a[q * 3] = x + mx * (d - u); a[q * 3 + 1] = y + my * (d - u); a[q * 3 + 2] = z + 0.0005;
  }
  A.needsUpdate = true;
};
R.frame = async (f) => {
  const { cam, gl, scene } = R;
  if (f.plate && f.plate !== R.plateSrc) { R.plateTex.image = await img(f.plate); R.plateTex.needsUpdate = true; R.plateSrc = f.plate; }
  cam.fov = f.cam.fov; cam.position.fromArray(f.cam.pos); cam.up.set(0, 1, 0); cam.lookAt(...f.cam.target); cam.updateProjectionMatrix();
  R.far.material.uniforms.shift.value.set(...(f.shift ?? [0, 0])); R.U.open.value = f.open; R.U.grow.value = f.grow ?? 1; for (const p of R.petals) bend(p, f.open);
  gl.render(scene, cam);
  return gl.domElement.toDataURL("image/png").slice(22);
};
