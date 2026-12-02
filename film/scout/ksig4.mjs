const c = (pos, target, fov = 40) => ({ pos, target, fov, near: 0.15, far: 3000 });
export default [
  { eval: "__film.world('stanford'); __film.hour(12)", run: 60 },
  { shot: "a_map", cam: c([17, 46, 27.01], [17, 0, 27], 40) },
  { eval: "__film.hour(22); __qa.scene.getObjectByName('player-location-arrow').visible=false; 1", run: 40 },
  { shot: "b_start", cam: c([27, 1.1, 37], [17, 4.6, 15], 38) },
  { shot: "c_start2", cam: c([9, 1.0, 34], [17, 4.6, 15], 38) },
  { shot: "d_mid", cam: c([20, 1.6, 27], [17, 3.6, 15], 38) },
  { shot: "e_steps", cam: c([17.3, 2.0, 22], [17, 2.6, 15], 38) },
  { shot: "f_end", cam: c([17, 2.3, 19.6], [17, 2.3, 15], 38) },
];
