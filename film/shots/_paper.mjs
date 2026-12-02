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
  P.THRU = 3.6;
  P.flight = (t) => {
    const v = P.o1view(8 * BEAT), D = P.dist(), ox = v.cx - 640, oy = 360 - v.cy;
    const A = [ox, oy, (D * v.w) / 1280], B = [ox - 2700, oy + 650, A[2] + 900], C = [ox - 1100, oy + 420, 1300], W = [P.GAP[0] - 640, 360 - P.GAP[1], -40];
    const x = t / P.THRU, a = 0.3, s = Math.min(1, a * (1 - Math.exp(-x / 0.06)) + (1 - a) * Math.min(1, x) ** 1.8), r = 1 - s;
    // Past the end of the curve carry straight on.
    const pos = [0, 1, 2].map((i) => r * r * r * A[i] + 3 * r * r * s * B[i] + 3 * r * s * s * C[i] + s * s * s * W[i] + Math.max(0, x - 1) * 4 * (W[i] - C[i]));
    const l = P.smooth(x / 0.5), look = [ox + (W[0] - ox) * l, oy + (W[1] - oy) * l, 0];
    if (pos[2] < 260) { const m = P.smooth((260 - pos[2]) / 200); look[0] += (pos[0] + (W[0] - C[0]) - look[0]) * m; look[1] += (pos[1] + (W[1] - C[1]) - look[1]) * m; look[2] = (pos[2] - C[2]) * m; }
    // Out point: turn up and right into the torn upper lip so the paper wipes the lens.
    const w = P.smooth((t - (P.THRU - 0.45)) / 0.6);
    look[0] += 260 * w; look[1] += 330 * w; look[2] += 120 * w;
    P.use({ pos, look, near: 1 });
    return P.worldCam([-6, 60, -18], 30, 0.02, 35);
  };
  P.GAP = [812, 250]; // where the camera threads the tear
};
