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
  P.GAP = [812, 250]; // where the camera threads the tear
};
