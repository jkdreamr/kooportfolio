const C = [-6, 0, -18];
const at = (az, d, y, ty = 0, fov = 32) => ({ pos: [C[0] + d * Math.sin(az * Math.PI / 180), y, C[2] + d * Math.cos(az * Math.PI / 180)], target: [C[0], ty, C[2]], fov });
export default [
  { eval: "__film.hour(5.6); Object.keys(__qa).join(',')", run: 30 },
  ...[0, 45, 90, 135, 180, 225, 270, 315].map((az) => ({ shot: `wide_${az}`, cam: at(az, 230, 55, -8) })),
  ...[0, 60, 120, 180, 240, 300].map((az) => ({ shot: `low_${az}`, cam: at(az, 150, -30, -12, 36) })),
  { shot: "top", cam: { pos: [-6, 200, -17], target: [-6, 0, -18], fov: 32 } },
  { eval: "__film.hour(6.5)", run: 10, shot: "h65", cam: at(20, 230, 55, -8) },
  { eval: "__film.hour(7.2)", run: 10, shot: "h72", cam: at(20, 230, 55, -8) },
  { eval: "__film.hour(8)", run: 10, shot: "h80", cam: at(20, 230, 55, -8) },
];
