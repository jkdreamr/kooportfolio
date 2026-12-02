const names = `(() => { const out = {}; __qa.scene.traverse((o) => { if (o.name) out[o.name] = (out[o.name] || 0) + 1; }); return out; })()`;
const npcs = `(() => { try { return __qa.npcCrowd('home'); } catch (e) { return String(e); } })()`;
const hide = `(() => { const a = __qa.scene.getObjectByName('player-location-arrow'); if (a) a.visible = false; return [__qa.runtime.x, __qa.runtime.z, __qa.player && __qa.player.children.map(c => c.name + ':' + c.type)]; })()`;
export default [
  { eval: "__film.hour(6.2)", run: 30 },
  { eval: names }, { eval: npcs }, { eval: hide },
  { shot: "warm", cam: { pos: [5, 2.2, -16], target: [-4, 6, -32], fov: 48 } },
  { shot: "street_w", cam: { pos: [-34, 1.8, -18], target: [0, 2.5, -18], fov: 40 } },
  { shot: "street_e", cam: { pos: [20, 1.8, -18], target: [-20, 2.5, -18], fov: 40 } },
  { shot: "street_mid", cam: { pos: [-17, 1.6, -17], target: [-5, 2.4, -19.5], fov: 45 } },
  { shot: "th_front", cam: { pos: [-4, 3, -22], target: [-4, 7, -39], fov: 40 } },
  { shot: "th_side", cam: { pos: [14, 5, -30], target: [-4, 6, -39], fov: 40 } },
  { shot: "th_nw", cam: { pos: [-20, 4, -34], target: [-4, 6.5, -39], fov: 40 } },
  { shot: "th_n", cam: { pos: [-4, 8, -62], target: [-4, 6, -39], fov: 40 } },
  { shot: "falls_s", cam: { pos: [-10, -6, 60], target: [-6, -8, 14], fov: 40 } },
  { shot: "falls_se", cam: { pos: [40, -14, 45], target: [0, -8, 14], fov: 40 } },
  { shot: "falls_sw", cam: { pos: [-45, -14, 40], target: [-5, -8, 14], fov: 40 } },
  { shot: "under_up", cam: { pos: [-8, -34, 44], target: [-6, 0, 12], fov: 45 } },
  { shot: "station", cam: { pos: [-50, 5, -8], target: [-36, 2, -18], fov: 40 } },
  { shot: "garden", cam: { pos: [-2, 2, 6], target: [-14, 2, -8], fov: 45 } },
  { eval: "__film.hour(5.6)", run: 10, shot: "street_56", cam: { pos: [-17, 1.6, -17], target: [-5, 2.4, -19.5], fov: 45 } },
  { eval: "__film.hour(5.9)", run: 10, shot: "street_59", cam: { pos: [-17, 1.6, -17], target: [-5, 2.4, -19.5], fov: 45 } },
  { eval: "__film.hour(6.5)", run: 10, shot: "street_65", cam: { pos: [-17, 1.6, -17], target: [-5, 2.4, -19.5], fov: 45 } },
];
