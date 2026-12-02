// Shared by the paper shots. `lib` runs once in the page before a take (shot.lib).
// Page coordinates are CSS px of the 1280x720 page; sheet space is x right, y up, z out
// of the page, origin at the page centre. BEAT: the film's beat (27.9 frames at 60 fps).
export const lib = () => {
  const P = __paper, BEAT = 223 / 8 / 60;
  P.BEAT = BEAT;
  P.W = P.words(); // page boxes of "Joshua", "Koo." and the nav
  const ink = (b, pad) => [b[0] - pad, 196 - pad + 4, b[2] + pad, 284 + pad - 4]; // heading boxes cut to the ink, not the line box
  P.R = { first: ink(P.W.first, 5), koo: ink(P.W.koo, 5), nav: [P.W.nav[0] - 8, P.W.nav[1] - 6, P.W.nav[2] + 8, P.W.nav[3] + 6] };
  P.kc = [(P.R.koo[0] + P.R.koo[2]) / 2, 240]; // centre of "Koo."
  P.wEnd = (P.R.koo[2] - P.R.koo[0]) / 0.44; // page px across the frame when the box is 44% of it (the word about 40%)
  // o1's framing: the whole page, then (beats 6 to 7) the dragged handle scales the word up with out-back overshoot; a slow creep after.
  P.o1view = (t) => {
    const x = Math.min(1, Math.max(0, (t - 6 * BEAT) / (0.8 * BEAT))), s = 1.70158, ob = 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
    const creep = Math.max(0, t - 6.8 * BEAT) / (1.2 * BEAT), k = x <= 0 ? 0 : ob;
    const w = Math.exp(Math.log(1100) + (Math.log(P.wEnd) - Math.log(1100)) * k) * (1 - 0.06 * creep * creep);
    return { cx: 640 + (P.kc[0] - 640) * Math.min(1, k), cy: 312 + (P.kc[1] - 312) * Math.min(1, k), w, roll: 0 };
  };
  // o2's flight (t = seconds into o2): from o1's last framing the camera swings out hard to the
  // left and up, so the page tilts back and the sky floods in, and keeps coming at the word on an
  // arc that goes through the page plane at THRU.
  P.THRU = 4.19;
  P.flight = (t) => {
    const v = P.o1view(8 * BEAT), D = P.dist(), ox = v.cx - 640, oy = 360 - v.cy, A2 = (D * v.w) / 1280, T1 = 1.9;
    const W = [P.GAP[0] - 640, 360 - P.GAP[1], -40];
    // Until the tear opens: orbit hard to the left of the word (the page swings back, its edge and the sky come in on
    // the right) while closing on it all the time, so the word never drops below a quarter of the frame.
    const polar = (t) => { const q = 1 - Math.exp(-t / 0.1), th = 0.95 * q, ph = 0.17 * q, r = A2 * (1 - 0.55 * Math.min(1, t / T1) ** 1.3); return [ox - r * Math.sin(th) * Math.cos(ph), oy + r * Math.sin(ph), r * Math.cos(th) * Math.cos(ph)]; };
    // Then straight at the gap, accelerating, through it at THRU and on.
    const P1 = polar(T1), s = Math.max(0, (t - T1) / (P.THRU - T1)), e = s < 1 ? s ** 2.4 : 1 + 2.4 * (s - 1);
    const pos = t <= T1 ? polar(t) : P1.map((p, i) => p + (W[i] - p) * e);
    const l = P.smooth((t - 0.6) / 1.6), look = [ox + (W[0] - ox) * l, oy + (W[1] - oy) * l, 0];
    if (pos[2] < 260) { const m = P.smooth((260 - pos[2]) / 200); look[0] += (pos[0] + (W[0] - P1[0]) - look[0]) * m; look[1] += (pos[1] + (W[1] - P1[1]) - look[1]) * m; look[2] = (pos[2] - P1[2]) * m; }
    P.use({ pos, look, near: 1 });
    return P.worldCam([-6, 60, -18], 30, 0.02, 35);
  };
  // v3 (o1 + o2 as one take, g = seconds from the film's first frame): no tool, just the rip.
  // The camera starts on the word (about 40% of frame width) already drifting left and closing, so the page turns in
  // perspective as the tear opens; it threads the gap at THRU3 (the bar 3 downbeat) and flies on into the sky, nose down.
  P.CUT = 223 / 60; P.THRU3 = 335 / 60;
  // o.wide (c1, filmed forwards and written backwards): the same move from the whole page, starting from rest, with no
  // world camera of its own.
  P.rip = (g, o = {}) => {
    const D = P.dist(), ox = (o.wide ? 640 : P.kc[0]) - 640, oy = 360 - (o.wide ? 312 : P.kc[1]), A2 = (D * (o.wide ? 1100 : P.wEnd)) / 1280, T1 = 4.0;
    const W = [P.GAP[0] - 640, 360 - P.GAP[1], -40];
    const polar = (t) => { const u = o.wide ? (t / T1) ** 1.7 : t / T1, q = Math.sin((Math.min(1, u) * Math.PI) / 2), th = 0.95 * q, ph = 0.18 * q, r = A2 * (1 - (o.wide ? 0.6 : 0.66) * u); return [ox - r * Math.sin(th) * Math.cos(ph), oy + r * Math.sin(ph), r * Math.cos(th) * Math.cos(ph)]; };
    const P1 = polar(T1), V1 = polar(T1).map((p, i) => (p - polar(T1 - 0.01)[i]) / 0.01), L = P.THRU3 + 0.75 - T1; // the lens meets the curled lip a little before it reaches the gap point
    const s = Math.max(0, (g - T1) / L), e = s < 1 ? s * s : 1 + 2 * (s - 1) + 12 * (s - 1) ** 2;
    const pos = g <= T1 ? polar(g) : P1.map((p, i) => { const a = p + V1[i] * (g - T1) * Math.max(0, 1 - s); return a + (W[i] - a) * Math.min(e, 1) + (W[i] - P1[i]) * Math.max(0, e - 1); });
    const l = P.smooth((g - 1.6) / 2.6), look = [ox + (W[0] - ox) * l, oy + (W[1] - oy) * l, 0];
    if (pos[2] < 260) { const m = P.smooth((260 - pos[2]) / 200); look[0] += (pos[0] + (W[0] - P1[0]) - look[0]) * m; look[1] += (pos[1] + (W[1] - P1[1]) - look[1]) * m; look[2] = (pos[2] - P1[2]) * m; }
    const dive = o.wide ? 0 : P.smooth((g - P.THRU3) / 1.7); look[1] -= 60 * dive; // nose down toward Home once through
    P.use({ pos, look, near: 1 });
    return o.wide ? null : P.worldCam([60, 46, -130], 30, 0.06, 35); // Home ([-6, 4, -18]) lies dead ahead of the through heading
  };
  // App seconds of tear at film time g (g0: the frame the paper parted): a slow close opening through o1,
  // breaking wide on the bar 2 downbeat (CUT), the lips curled right back as the camera goes through.
  P.tearAt = (g, g0) => {
    const K = [[g0, 0.004], [P.CUT, 0.07], [P.CUT + 0.15, 0.27], [P.THRU3 - 0.1, 0.42], [P.THRU3 + 0.3, 0.72], [P.CUT * 2, 1.25]];
    for (let i = 1; i < K.length; i++) if (g <= K[i][0] || i === K.length - 1) return K[i - 1][1] + ((K[i][1] - K[i - 1][1]) * (g - K[i - 1][0])) / (K[i][0] - K[i - 1][0]);
  };
  P.GAP = [812, 250]; // where the camera threads the tear
};

// The world behind c1's tear: the last pose of the reveal session's r5 (its __step(n), n = 26 + log 4 / log 1.5: straight
// down the island's axis at 0.73 rad elevation, view width 0.02 m x 1.5^n, dusk), still falling away a little.
export const R5 = { hour: 18.9, n: 26 + Math.log(4) / Math.log(1.5), cam: (n) => { const d = (0.02 * 1.5 ** n) / 1.121; return { pos: [0, Math.sin(0.73) * d, -16 + Math.cos(0.73) * d], target: [0, 0, -16], fov: 35, near: 1, far: 20000 }; } };
