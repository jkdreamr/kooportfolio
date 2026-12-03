// Scout: Memorial Church's front door seen from the Quad push line (x 20), closing in at door height.
import { enterStanford, pageSetup } from "../shots/_stanford.mjs";
const Z = [50, 53, 55, 56, 56.5, 57, 57.3, 57.5, 57.7, 57.9, 58.2, 58.6], Y = +(process.env.PY || 1.0);
const frame = `(t, f) => { const Z = ${JSON.stringify(Z)}, z = Z[Math.min(Z.length - 1, f)]; __film.hour(${process.env.PH || 17.6}); __qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; }); __film.cam = { pos: [20, ${Y}, z], target: [20, ${Y}, z + 8], roll: 0, fov: 70, near: 0.06 }; }`;
export default { id: "pchurch", frames: Z.length * 2, pageSetup, setup: enterStanford(+(process.env.PH || 17.6)), frame, preroll: 0 };
