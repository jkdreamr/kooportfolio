// Shared by the paper shots. `lib` runs once in the page before a take (shot.lib).
// Page coordinates are CSS px of the 1280x720 page; sheet space is x right, y up, z out
// of the page, origin at the page centre.
export const KOO_BOX = [[679, 200], [849, 200], [849, 282], [679, 282]]; // the word Koo, 3 to 7 px of air
export const SHEET = [[0, 0], [1280, 0], [1280, 720], [0, 720]];
export const lib = () => {
  const P = __paper, O1 = 223 / 60;
  // One flight over o1 + o2 (T = seconds from the start of o1): flat boring page until
  // 1.86 s, then the camera swings out and back so the page tilts away as a sheet standing
  // in the sky, and dives at the word, through the page plane 2.3 s into o2.
  P.flight = (T) => {
    const D = P.dist(), zf = (D * 1100) / 1280, A = [0, 48, zf], B = [-1700, 520, zf + 1500], C = [-1000, 560, 1500], W = [126, 119, -80];
    const u = Math.max(0, (T - 1.86) / (O1 + 2.3 - 1.86)), s = Math.min(1, u) ** 1.25, r = 1 - s;
    // Past the end of the curve carry straight on at the same speed.
    const pos = [0, 1, 2].map((i) => r * r * r * A[i] + 3 * r * r * s * B[i] + 3 * r * s * s * C[i] + s * s * s * W[i] + Math.max(0, u - 1) * 3.75 * (W[i] - C[i]));
    const l = P.smooth(u / 0.3), look = [126 * l, 48 + (119 - 48) * l, 0];
    // Past the page plane keep looking straight ahead.
    if (pos[2] < 150) { look[0] = pos[0] + (126 - C[0]) ; look[1] = pos[1] + (119 - C[1]); look[2] = pos[2] - C[2]; }
    P.use({ pos, look, near: 2 });
    return P.worldCam([-6, 60, -18], 30, 0.02, 35);
  };
};
