const c = (pos, target, fov = 40) => ({ pos, target, fov, near: 0.15, far: 3000 });
export default [
  { eval: "__film.world('stanford'); __film.hour(22); [__qa.camera.near, __qa.camera.far]", run: 90 },
  { shot: "a_wide", cam: c([17, 14, 50], [17, 4, 17]) },
  { shot: "b_front", cam: c([17, 3, 34], [17, 4, 17]) },
  { shot: "c_low", cam: c([24, 1.0, 29], [17, 4.5, 16], 35) },
  { shot: "d_door", cam: c([17, 2.2, 23], [17, 2.2, 17]) },
  { shot: "e_lowleft", cam: c([8, 0.8, 30], [17, 4, 16], 30) },
  { shot: "f_far", cam: c([30, 6, 60], [17, 5, 16], 28) },
];
