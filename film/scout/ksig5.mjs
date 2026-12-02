const c = (pos, target, fov = 40) => ({ pos, target, fov, near: 0.15, far: 3000 });
export default [
  { eval: "__film.world('stanford'); __film.hour(12)", run: 60 },
  { shot: "0_dummy", cam: c([17, 40, 25.01], [17, 0, 25], 40) },
  { shot: "a_map", cam: c([17, 40, 25.01], [17, 0, 25], 40) },
  { eval: "__film.hour(22); __qa.scene.getObjectByName('player-location-arrow').visible=false; 1", run: 40 },
  { shot: "b", cam: c([27, 0.9, 26.5], [17, 4.4, 15], 36) },
  { shot: "c", cam: c([23, 1.4, 24.6], [17, 3.6, 15], 36) },
  { shot: "d", cam: c([19.5, 2.0, 23], [17, 2.8, 15], 36) },
  { shot: "e", cam: c([17.2, 2.4, 21.2], [17, 2.2, 15], 36) },
  { shot: "f", cam: c([8, 0.9, 26], [17, 4.4, 15], 36) },
];
