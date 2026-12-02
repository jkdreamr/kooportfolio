// First look at every sports scene with the app's own camera.
const enter = (id) => [
  { eval: `__film.go('${id}'); __film.G().scene`, wait: 6000, run: 60 },
  { wait: 3000, run: 30, cam: null, shot: "s0_" + id },
  { eval: `JSON.stringify({cam: __qa.camera.position.toArray().map(v=>+v.toFixed(1)), fov: __qa.camera.fov, games: Object.keys(__qa.games), st: Object.fromEntries(Object.entries(__qa.games).map(([k,v])=>[k,v.state()]))}).slice(0,1500)` },
  { eval: "__film.go('hub')", wait: 1500, run: 20 },
];
export default [
  { eval: "__film.world('stanford'); __film.hour(17.5); __film.teleport(0, 40)", run: 60 },
  ...["rowing", "basketball", "skate", "badminton", "golf", "gym", "boathouse"].flatMap(enter),
];
