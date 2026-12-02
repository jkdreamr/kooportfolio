// Scout for the show-around cut: named scene objects with world centres, and top-down maps of the whole Stanford island.
import { enterStanford } from "../shots/_stanford.mjs";
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const names = `(() => { const S = __qa.scene; S.updateMatrixWorld(true); const V = __qa.camera.position.constructor, B = new V(), out = {};
  S.traverse((o) => { if (!o.name || /film/.test(o.name)) return; o.getWorldPosition(B); const k = o.name; (out[k] = out[k] || []).length < 3 && out[k].push([+B.x.toFixed(1), +B.y.toFixed(1), +B.z.toFixed(1), o.type[0], o.count || 0]); });
  return out; })()`;
const top = (n, x, z, y) => ({ shot: n, cam: { pos: [x, y, z], target: [x, 0, z - 0.01], fov: 40, near: 0.06 } });
const plan = [{ eval: hide }, { run: 1 }, top("pl_blank", 20, 40, 150), top("pl_all", 20, 40, 220), top("pl_n", 20, 15, 80), top("pl_s", 20, 65, 80), top("pl_w", -30, 40, 80), top("pl_e", 70, 40, 80), { eval: names }];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
