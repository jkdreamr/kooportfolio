// Scout j1: jet journey from home at a few ride progresses and jet-relative framings; also checks lib jetPose against the scene.
import fs from "node:fs";
import "../lib/korea-day.js";
const lib = fs.readFileSync(new URL("../lib/korea-day.js", import.meta.url), "utf8");
const H = +(process.env.HOUR ?? 17.6);
const rel = (p, back, up, side, look = [0, 0, 0], fov = 40) => {
  const j = __kd.jetPose(p), f = [Math.sin(j.heading), Math.cos(j.heading)], r = [-f[1], f[0]];
  return { pos: [j.x - f[0] * back + r[0] * side, j.y + up, j.z - f[1] * back + r[1] * side], target: [j.x + f[0] * look[0] + r[0] * look[2], j.y + look[1], j.z + f[1] * look[0] + r[1] * look[2]], fov };
};
const views = { chase: (p) => rel(p, 14, 5, 0, [6, 0, 0], 50), wingL: (p) => rel(p, 9, 3.2, -7, [10, -2, 3], 42), sideR: (p) => rel(p, -4, 0.6, 16, [0, 0.5, 0], 34), front: (p) => rel(p, -16, 0.2, -5, [0, 0.6, 0], 38), high: (p) => rel(p, 22, 12, -10, [8, -4, 0], 36) };
const ps = (process.env.PS ?? "0.05,0.10,0.137,0.18,0.22,0.26").split(",").map(Number);
export default [
  { eval: lib },
  { eval: `__qa.game.setState({panel:"none"}); 1`, wait: 1500, run: 5 },
  { eval: `__qa.useTimeOfDay.getState().setMode("sunset"); __qa.daylightClock.hour=${H}; __qa.runtime.x=26.6; __qa.runtime.z=-9.8; __film.journey("korea","plane"); 1` },
  { wait: 3000, run: 10 }, { wait: 2000, run: 110 },
  { eval: "[__qa.journey.phase, __qa.journey.p, __qa.daylightClock.hour]" },
  { shot: "home_wide", cam: { pos: [150, 60, 190], target: [0, 0, 0], fov: 32 } },
  ...ps.flatMap((p) => [
    { eval: `__qa.journey.seek=${p}; 1`, run: 2 },
    { eval: `(()=>{let o=__qa.scene.getObjectByName("in-world-journey"); let best=null; o.traverse(c=>{ if(c.isGroup && c.children.length && !best && c!==o && c.position.y>1) best=c; }); const j=__kd.jetPose(${p}); return {p:__qa.journey.p, hour:__qa.daylightClock.hour, lib:[j.x,j.y,j.z,j.heading].map(v=>+v.toFixed(2)), scene: best? [...best.position.toArray(), best.rotation.y].map(v=>+v.toFixed(2)):null}})()` },
    ...Object.entries(views).map(([k, v]) => ({ shot: `j1_${k}_p${p}`, cam: v(p) })),
  ]),
];
