// Page-side helpers for the korea-day sequence (j1 to j3). Film-only; injected with page.addScriptTag.
// jetPose(p) is a port of the plane branch of journeyPose (src/game/core/journeyPath.ts) for the Home stand,
// so a shot can place the camera for the same frame the journey draws the jet (checked against the scene: see scout/kd-jet.mjs).
(() => {
  const ease = (x) => { const p = Math.max(0, Math.min(1, x)); return p * p * p * (p * (p * 6 - 15) + 10); };
  const dist = (p) => { const r = 0.18; if (p > 1 - r) return 1 - dist(1 - p); if (p >= r) return (p - r / 2) / (1 - r); const t = p / r; return (r * (t ** 3 - 0.5 * t ** 4)) / (1 - r); };
  const speed = (p) => { const q = Math.min(p, 1 - p) / 0.18; return q >= 1 ? 1 / 0.82 : (3 * q * q - 2 * q * q * q) / 0.82; };
  const LIFT = 0.07, TOUCH = 0.945, DEG = Math.PI / 180, mix = (a, b, w) => a + (b - a) * w;
  const alt = (s) => (s <= LIFT || s >= TOUCH ? 0 : s < 0.36 ? 36 * ease((s - LIFT) / (0.36 - LIFT)) : s <= 0.64 ? 36 : 36 * (1 - ease((s - 0.64) / (TOUCH - 0.64))));
  const T = { climbOut: 30, veer: 25, veerAngle: Math.PI / 3, turn: 30, taxi: 2 };
  const VS = Math.sin(T.veerAngle), VC = Math.cos(T.veerAngle);
  const CROSS = (T.turn * (1 + VC) - T.veer * (1 - VC) - 2 * T.taxi) / VS, FINAL = T.climbOut + (T.veer + T.turn) * VS + CROSS * VC;
  const LEGS = [[T.climbOut, 0], [T.veerAngle * T.veer, -T.veer], [CROSS, 0], [(Math.PI + T.veerAngle) * T.turn, T.turn], [FINAL, 0], [Math.PI * T.taxi, T.taxi]];
  const LEN = LEGS.reduce((a, [l]) => a + l, 0);
  const track = (m) => {
    let left = Math.max(0, Math.min(LEN, m)), x = 0, z = 0, h = 0, k = 0;
    for (const [length, r] of LEGS) {
      const d = Math.min(left, length);
      if (r === 0) { x += Math.sin(h) * d; z += Math.cos(h) * d; }
      else { const cx = x + Math.cos(h) * r, cz = z - Math.sin(h) * r; h += d / r; x = cx - Math.cos(h) * r; z = cz + Math.sin(h) * r; }
      k = r ? 1 / r : 0; left -= d; if (left <= 0) break;
    }
    return { x, z, heading: h, curvature: k };
  };
  const N = 512, raw = new Float64Array(N + 1), bank = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) raw[i] = track((i / N) * LEN).curvature;
  const win = Math.round((18 / LEN) * N);
  for (let i = 0; i <= N; i++) { let sum = 0, w8 = 0; for (let k = -win; k <= win; k++) { const j = i + k; if (j < 0 || j > N) continue; const w = 1 - Math.abs(k) / (win + 1); sum += raw[j] * w; w8 += w; } bank[i] = sum / w8; }
  const curv = (s) => { const f = Math.max(0, Math.min(1, s)) * N, i = Math.min(N - 1, Math.floor(f)); return bank[i] + (bank[i + 1] - bank[i]) * (f - i); };
  const pitch = (s) => {
    const fpa = Math.atan((alt(s + 1e-4) - alt(s - 1e-4)) / 2e-4 / LEN) / DEG;
    let deg = 9 * ease((s - 0.036) / 0.06);
    deg = mix(deg, 16 * Math.tanh((fpa + 4) / 16), ease((s - 0.08) / 0.05));
    deg = mix(deg, 2, ease((s - 0.26) / 0.13));
    return deg * DEG; // first half of the ride only
  };
  const GATE = [27, -12]; // HOME_AIRPORT_GATE
  const jetPose = (p) => {
    const s = dist(p), pt = pitch(s), tr = track(s * LEN), v = speed(p);
    return { x: GATE[0] + tr.x, y: 1.2 + alt(s) + Math.max(0, 0.6 * Math.sin(pt) - 1.2 * (1 - Math.cos(pt))), z: GATE[1] + 4 + tr.z, heading: tr.heading, pitch: -pt,
      roll: -Math.atan(7.4 * v * v * curv(s)) * ease((s - 0.1) / 0.06) * ease((0.905 - s) / 0.075), s };
  };
  // Hide scene objects for good (the app rewrites .visible every frame, so pin the property).
  const hide = (...names) => { const scene = window.__qa.scene; let n = 0; scene.traverse((o) => { if (names.includes(o.name) && !o.__kdHidden) { Object.defineProperty(o, "visible", { get: () => false, set() {}, configurable: true }); o.__kdHidden = true; n++; } }); return n; };
  const smooth = (x) => { const p = Math.max(0, Math.min(1, x)); return p * p * (3 - 2 * p); };
  (typeof window !== "undefined" ? window : globalThis).__kd = { jetPose, hide, ease, smooth, mix };
})();
// Shot progress 0..1 that keeps moving through both cuts (and the handle frames) and eases in between.
window.__kd.glide = (u, k = 0.6) => (1 - k) * u + k * window.__kd.smooth(u);
window.__kd.lerp3 = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
// Quadratic Bezier through a control point: a curved move with no corner.
window.__kd.bez = (a, c, b, w) => a.map((v, i) => (1 - w) * (1 - w) * v + 2 * (1 - w) * w * c[i] + w * w * b[i]);
// Korea dusk: hold the hour, drop the avatar and its marker, and draw a few frames so frame 0 is a finished picture.
// Right after __film.freeze() the app's render loop is still parked on the browser's own animation frame; until
// that fires once the virtual clock has nothing to step and frame 0 would be captured blank.
window.__kd.ready = () => new Promise((res) => {
  const info = __qa.gl.info.render;
  const tick = () => { const n = info.frame; __film.step(0.001); if (info.frame > n) res(); else setTimeout(tick, 50); };
  tick();
});
window.__kd.dusk = async (cam, hour = 18.6) => {
  await __kd.ready();
  __film.hour(hour);
  __kd.hide("player-location-arrow", "village-player");
  __film.cam = cam;
  __film.run(6, 1000 / 60);
};
// FPV flight along a Catmull-Rom spline through keys [[x,y,z],...] at constant speed (never eases: the shot is
// at full speed on frame 0 and still moving at the cut). The lens looks `ahead` units down the path and banks into turns.
window.__kd.path = (keys, { ahead = 9, bank = 0.5, maxRoll = 0.3, lift = 0 } = {}) => {
  const P = [keys[0], ...keys, keys[keys.length - 1]], N = 80 * (keys.length - 1);
  const cr = (u) => {
    const f = Math.max(0, Math.min(keys.length - 1 - 1e-9, u)), i = Math.floor(f), t = f - i, [a, b, c, d] = [P[i], P[i + 1], P[i + 2], P[i + 3]];
    return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - 3 * c[k] + d[k] - a[k]) * t * t * t));
  };
  const pts = [], len = [0];
  for (let i = 0; i <= N; i++) { pts.push(cr((i / N) * (keys.length - 1))); if (i) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k]))); }
  const L = len[N];
  const at = (s) => {
    if (s >= L) { const a = pts[N - 1], b = pts[N], d = Math.hypot(...b.map((v, k) => v - a[k])); return b.map((v, k) => v + ((v - a[k]) / d) * (s - L)); } // run straight on past the last key
    let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
    const w = (s - len[lo]) / (len[hi] - len[lo] || 1); return pts[lo].map((v, k) => v + (pts[hi][k] - v) * w);
  };
  const head = (s) => { const a = at(s), b = at(s + 1.5); return Math.atan2(b[0] - a[0], b[2] - a[2]); };
  return { length: L, at, cam: (s, extra = {}) => {
    let dh = head(s + ahead) - head(Math.max(0, s - 2)); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const t = at(s + ahead); t[1] += lift;
    return { pos: at(s), target: t, roll: Math.max(-maxRoll, Math.min(maxRoll, dh * bank)), ...extra };
  } };
};
// A camera bolted to the jet: offsets are [forward, up, right] in the jet's own frame (heading, pitch and bank), so the airframe
// stays put in the picture while the world tilts and falls away.
window.__kd.jetCam = (p, off, look, extra = {}) => {
  const j = window.__kd.jetPose(p), pt = -j.pitch, ch = Math.cos(j.heading), sh = Math.sin(j.heading);
  const F = [sh * Math.cos(pt), Math.sin(pt), ch * Math.cos(pt)], R0 = [-ch, 0, sh], U0 = [-sh * Math.sin(pt), Math.cos(pt), -ch * Math.sin(pt)];
  const c = Math.cos(j.roll), s = -Math.sin(j.roll);
  const R = R0.map((v, i) => v * c + U0[i] * s), U = U0.map((v, i) => U0[i] * c - R0[i] * s);
  const at = (o) => [j.x, j.y, j.z].map((v, i) => v + F[i] * o[0] + U[i] * o[1] + R[i] * o[2]);
  return { pos: at(off), target: at(look), roll: -j.roll, ...extra };
};
// The jet where the ride really draws it (journeyRidePose): Home's track eased onto Korea's (same shape, gate at 58,61) inside the veil.
window.__kd.ridePose = (p) => {
  const j = window.__kd.jetPose(p), b = window.__kd.ease((p - 0.3) / 0.4);
  return { ...j, x: j.x + 31 * b, z: j.z + 73 * b };
};
// Film-only: drive the journey's fog veil from the shot (the site ties it to ride progress). Takes over the same value
// the ride writes each frame (journeyAtmosphere.veil, src/game/world/env/atmosphere.ts); nothing under src/ changes.
window.__kd.veil = async (v = 0) => {
  window.__kd.veilValue = v;
  if (window.__kd.veilHooked) return;
  const m = await import("/src/game/world/env/atmosphere.ts");
  Object.defineProperty(m.journeyAtmosphere, "veil", { get: () => window.__kd.veilValue, set() {}, configurable: true });
  window.__kd.veilHooked = true;
};

// ---- Ring chain (film/RINGS.md): film-only props, built from the app's own three.js instance. Nothing under src/ changes.
window.__kd.three = async () => {
  if (window.__kd.THREE) return window.__kd.THREE;
  const src = await (await fetch("/src/game/world/Models.tsx")).text(), m = src.match(/["']([^"']*\/deps\/three\.js[^"']*)["']/);
  return (window.__kd.THREE = await import(m ? m[1] : "/node_modules/.vite/deps/three.js"));
};
const kdFlat = (T, color, extra = {}) => new T.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });
// Black fan face in the jet's right intake: a black disc just ahead of the site's own intake face, dark blades and a hub
// with a pale spiral mark that spin. __kd.fan(p, spin) places it on the jet at ride progress p.
window.__kd.fan = async (local) => {
  const T = await window.__kd.three(), g = new T.Group(), spin = new T.Group();
  const disc = new T.Mesh(new T.CircleGeometry(0.335, 48), kdFlat(T, "#000000"));
  g.add(disc);
  for (let i = 0; i < 14; i++) {
    const b = new T.Mesh(new T.BoxGeometry(0.035, 0.27, 0.004), kdFlat(T, "#1b2228"));
    b.position.set(Math.sin((i / 14) * 6.2832) * 0.165, Math.cos((i / 14) * 6.2832) * 0.165, 0.006); b.rotation.z = -(i / 14) * 6.2832 + 0.35; spin.add(b);
  }
  const hub = new T.Mesh(new T.ConeGeometry(0.075, 0.09, 20), kdFlat(T, "#2b343b")); hub.rotation.x = Math.PI / 2; hub.position.z = 0.045; spin.add(hub);
  const mark = new T.Mesh(new T.BoxGeometry(0.012, 0.05, 0.004), kdFlat(T, "#d6d4c5")); mark.position.set(0.03, 0.012, 0.062); mark.rotation.z = 0.6; spin.add(mark);
  g.add(spin); g.name = "kd-fan"; window.__qa.scene.add(g);
  window.__kd.fanAt = (p, a) => {
    const j = window.__kd.jetPose(p); let [x, y, z] = local;
    const cr = Math.cos(j.roll), sr = Math.sin(j.roll); [x, y] = [x * cr - y * sr, x * sr + y * cr];
    const cp = Math.cos(j.pitch), sp = Math.sin(j.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const ch = Math.cos(j.heading), sh = Math.sin(j.heading); [x, z] = [x * ch + z * sh, -x * sh + z * ch];
    g.position.set(j.x + x, j.y + y, j.z + z); g.rotation.set(j.pitch, j.heading, j.roll, "YXZ"); spin.rotation.z = a;
  };
};
// Red paper lantern (film-only prop) hung at `pos`: glowing paper body (#FF7A1A at the waist, red toward the caps), ribs,
// dark caps, cord and tassel. Unlit and fog-free so the glow is the same colour from outside and inside.
window.__kd.lantern = async (pos, R = 0.85, side = [0, 0, 1], ground = 0.17) => {
  const T = await window.__kd.three(), g = new T.Group(), geo = new T.SphereGeometry(R, 40, 28), P = geo.attributes.position, col = [];
  const glow = new T.Color("#FF7A1A"), red = new T.Color("#C4221A"), c = new T.Color();
  for (let i = 0; i < P.count; i++) { const k = Math.min(1, Math.max(0, (Math.abs(P.getY(i)) / R - 0.72) / 0.26)); c.copy(glow).lerp(red, k * k * (3 - 2 * k)); col.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  const body = new T.Mesh(geo, kdFlat(T, "#ffffff", { vertexColors: true })); body.scale.y = 0.9; g.add(body);
  const inside = new T.Mesh(new T.SphereGeometry(R * 0.998, 40, 28), kdFlat(T, "#FF7A1A", { side: T.BackSide })); inside.scale.y = 0.9; g.add(inside); // from inside: one flat glow
  for (const a of [-0.55, 0.55]) { const r = new T.Mesh(new T.TorusGeometry(R * Math.cos(a) * 1.012, 0.01, 6, 48), kdFlat(T, "#E0560F")); r.rotation.x = Math.PI / 2; r.position.y = R * 0.9 * Math.sin(a); g.add(r); }
  for (const s of [-1, 1]) { const cap = new T.Mesh(new T.CylinderGeometry(R * 0.36, R * 0.36, 0.1, 24), kdFlat(T, "#1c1410")); cap.position.y = s * R * 0.9; g.add(cap); }
  const top = R * 0.9 + 0.5, wood = new T.MeshLambertMaterial({ color: "#4a2f22" }), at = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  at(new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.5, 6), kdFlat(T, "#1c1410")), 0, R * 0.9 + 0.25, 0);
  at(new T.Mesh(new T.CylinderGeometry(0.04, 0.015, 0.4, 8), kdFlat(T, "#C4221A")), 0, -R * 0.9 - 0.25, 0);
  // hung from a wooden post and arm standing in the street on one side of the line of flight
  const reach = R + 0.9, h = pos[1] - ground + top + 0.3;
  at(new T.Mesh(new T.BoxGeometry(0.16, h, 0.16), wood), -side[0] * reach, top + 0.3 - h / 2, -side[2] * reach);
  const arm = at(new T.Mesh(new T.BoxGeometry(0.1, 0.1, reach + 0.3), wood), -side[0] * (reach - 0.3) / 2, top, -side[2] * (reach - 0.3) / 2); arm.rotation.y = Math.atan2(side[0], side[2]);
  // a figure on the other side looking up at it: skirt, jacket, head, hair, one arm raised toward the lantern
  const p = new T.Group(), lam = (c) => new T.MeshLambertMaterial({ color: c }), add = (m, x, y, z) => { m.position.set(x, y, z); p.add(m); return m; };
  add(new T.Mesh(new T.CylinderGeometry(0.12, 0.3, 0.62, 10), lam("#b8324a")), 0, 0.31, 0);
  add(new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.3, 10), lam("#efe6d2")), 0, 0.76, 0);
  add(new T.Mesh(new T.SphereGeometry(0.13, 12, 10), lam("#e8b998")), 0, 1.03, 0);
  add(new T.Mesh(new T.SphereGeometry(0.14, 12, 10, 0, 6.2832, 0, 1.75), lam("#1e1a1c")), 0, 1.05, -0.02);
  const a1 = add(new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.42, 6), lam("#efe6d2")), 0.2, 0.92, 0.05); a1.rotation.z = -2.5;
  const a2 = add(new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.36, 6), lam("#efe6d2")), -0.17, 0.72, 0); a2.rotation.z = -0.15;
  p.position.set(side[0] * (R + 0.75), ground - pos[1], side[2] * (R + 0.75)); p.rotation.y = Math.atan2(-side[0], -side[2]); g.add(p);
  g.position.set(...pos); g.name = "kd-lantern"; window.__qa.scene.add(g);
};
// Film-only dark cover (a deck's shadow): an axis-aligned block, flat and fog-free. Returns a setter for its opacity.
window.__kd.cover = async ([x, y, z], color = "#05070b") => {
  const T = await window.__kd.three(), m = kdFlat(T, color, { side: T.DoubleSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false }); // drawn over what is inside it (water, girders)
  const b = new T.Mesh(new T.BoxGeometry(x[1] - x[0], y[1] - y[0], z[1] - z[0]), m); b.position.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2); b.renderOrder = 9999; b.name = "kd-cover"; window.__qa.scene.add(b);
  window.__kd.coverSet = (o) => { m.opacity = o; b.visible = o > 0.001; };
  window.__kd.coverSet(0);
};
// Film-only dark passage the lens starts inside and leaves through its open end (the far side of that deck): a box of
// half-size [w, h] and length L along pos -> target, open at the front, whose front edge is `lead` ahead of pos.
window.__kd.passage = async (pos, target, { w = 0.9, h = 0.5, L = 6, lead = 2.7, color = "#05070b" } = {}) => {
  const T = await window.__kd.three(), dark = kdFlat(T, color, { side: T.DoubleSide }), none = kdFlat(T, color, { visible: false });
  const b = new T.Mesh(new T.BoxGeometry(2 * w, 2 * h, L), [dark, dark, dark, dark, none, dark]);
  const d = new T.Vector3(target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]).normalize();
  b.position.set(pos[0] + d.x * (lead - L / 2), pos[1] + d.y * (lead - L / 2), pos[2] + d.z * (lead - L / 2)); b.lookAt(pos[0] + d.x * 50, pos[1] + d.y * 50, pos[2] + d.z * 50); b.name = "kd-passage"; window.__qa.scene.add(b);
};
