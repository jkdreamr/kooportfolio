const wide = { pos: [150, 60, 190], target: [0, 0, 0], fov: 32 };
export default [
  { eval: "__film.hour(5.6)", run: 20, shot: "home_dawn", cam: wide },
  { eval: "__film.hour(23)", run: 20, shot: "home_night", cam: { pos: [5, 2.2, -16], target: [-4, 6, -32], fov: 48 } },
  { eval: "__film.world('stanford'); __film.hour(18.4); __film.G().world", run: 90, shot: "stanford_sunset", cam: { pos: [164, -35, 226], target: [14, -12, 36], fov: 32 } },
  { shot: "stanford_oval", cam: { pos: [48, 20, 68], target: [18, 8, 24], fov: 34 } },
  { eval: "__film.go('basketball'); __film.G().scene", run: 90, cam: null, shot: "basketball" },
  { eval: "__film.go('hub'); __film.world('korea'); __film.hour(23); [__film.G().scene, __film.G().world]", run: 120, shot: "korea_night", cam: { pos: [10, 18, 36], target: [-20, 6, -8], fov: 34 } },
  { shot: "korea_wide", cam: { pos: [150, 50, 230], target: [0, 0, 22], fov: 32 } },
  { eval: "__film.go('subway'); __film.G().scene", run: 120, cam: null, shot: "subway" },
];
