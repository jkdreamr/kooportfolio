// Interiors and games load lazily: give them real time (wait) as well as world frames (run).
const enter = (id) => [
  { eval: `__film.go('${id}'); __film.G().scene`, wait: 6000, run: 60 },
  { wait: 3000, run: 30, cam: null, shot: id },
];
export default [
  { eval: "__film.world('stanford'); __film.hour(21.5)", run: 60 },
  ...enter("basketball"),
  ...enter("kappa"),
  { eval: "__film.go('hub')", wait: 2000, run: 30 },
  { shot: "kappa_exterior_probe", cam: { pos: [48, 20, 68], target: [18, 8, 24], fov: 34 } },
];
