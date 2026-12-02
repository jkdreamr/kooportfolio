const enter = (id) => [
  { eval: `__film.teleport(0,-10); __film.go('${id}'); __film.G().scene`, wait: 8000, run: 60 },
  { wait: 3000, run: 30, cam: null, shot: "def_" + id },
  { eval: "__film.go('hub')", wait: 1500, run: 20 },
];
export default [
  { eval: "__film.hour(23)", run: 20 },
  ...enter("writing"), ...enter("music"), ...enter("go"), ...enter("kitchen"),
  { shot: "home_night_wide", cam: { pos: [150, 60, 190], target: [-6, 0, -18], fov: 32 } },
  { eval: "__film.world('korea'); __film.hour(23); __film.G().world", wait: 5000, run: 120 },
  ...enter("cognition"),
];
