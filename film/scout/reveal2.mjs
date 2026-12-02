export default [
  { eval: "__film.world('korea'); __film.hour(23); __film.G().world", run: 120 },
  { shot: "korea_wide", cam: { pos: [150, 50, 230], target: [0, 0, 22], fov: 32 } },
  { eval: `__film.teleport(0,-10); __film.go('cognition'); __film.G().scene`, wait: 8000, run: 60 },
  { wait: 3000, run: 30, cam: null, shot: "def_cognition" },
];
