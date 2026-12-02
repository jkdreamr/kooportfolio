// h4: the Town Hall tower and its gardens, a quarter orbit from the south-east round to the south-west.
import { homeShot, secs } from "./_home.mjs";
const frames = 223, T = secs(frames);
const C = [-4, 6.5, -39], keys = [];
for (let i = 0; i <= 6; i++) {
  const u = i / 6, a = ((62 - 90 * u) * Math.PI) / 180, r = 27 - 3 * u;
  keys.push({ t: T * u, pos: [C[0] + r * Math.sin(a), 5 + 3 * u, C[2] + r * Math.cos(a)], target: C, fov: 38 });
}
export default homeShot({ id: "h4", frames, hours: [6.7, 7.2], path: { rest: false, keys } });
