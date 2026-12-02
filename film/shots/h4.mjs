// h4: the Town Hall tower from across the north rim, rising in a slow arc as the village opens up behind it.
import { homeShot, secs } from "./_home.mjs";
const frames = 223, T = secs(frames);
const C = [-4, 6.5, -39];
// Stay 23+ units from the keep: closer than about 18 the site cuts the roof away.
export default homeShot({
  id: "h4", frames, hours: [6.7, 7.2],
  path: { rest: false, keys: [
    { t: 0, pos: [-13, 6, -61], target: C, fov: 38 },
    { t: T / 2, pos: [-4, 7.6, -62], target: C, fov: 38 },
    { t: T, pos: [4, 9.5, -61.5], target: C, fov: 38 },
  ] },
});
