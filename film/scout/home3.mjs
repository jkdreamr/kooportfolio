import { LIB } from "../shots/_home.mjs";
const street = { pos: [-17, 1.6, -17], target: [-5, 2.4, -19.5], fov: 45 };
export default [
  { eval: LIB }, { eval: "__home.hour(6.3); __home.warm(25); __qa.camera.near + ' ' + __qa.camera.far + ' ' + __qa.camera.fov" },
  { shot: "street", cam: street },
  { shot: "street_w", cam: { pos: [-34, 1.4, -18], target: [0, 2.5, -18], fov: 40 } },
  { shot: "street_e", cam: { pos: [20, 1.4, -18], target: [-20, 2.5, -18], fov: 40 } },
  { shot: "th_front", cam: { pos: [-4, 3, -22], target: [-4, 7, -39], fov: 40 } },
  { shot: "th_n", cam: { pos: [-4, 8, -62], target: [-4, 6, -39], fov: 40 } },
  { shot: "garden", cam: { pos: [-2, 1.2, 6], target: [-14, 2, -8], fov: 45 } },
  { shot: "kitchen", cam: { pos: [-22, 1.2, -1], target: [-8, 2, -6], fov: 45 } },
  { shot: "player", cam: { pos: [-2.5, 1.5, 11], target: [-2.5, 1, 5], fov: 40 } },
  { shot: "wheel", cam: { pos: [34, -8, 38], target: [20, -5, 14], fov: 40 } },
  { shot: "wheel2", cam: { pos: [10, -10, 40], target: [22, -4, 12], fov: 40 } },
  { eval: "JSON.stringify(__qa.npcCrowd('home').map(n => [n.actor.id, +n.actor.x.toFixed(1), +n.actor.z.toFixed(1), n.actor.moving]))" },
  { eval: "(() => { const o = __qa.scene.getObjectByName('rail-engine-baked'); const v = new __qa.camera.position.constructor(); o.getWorldPosition(v); return [v.x, v.y, v.z]; })()" },
];
