// Street-level scout for the fly-through rebuild: a top-down map plus samples along candidate flight lines.
const hide = "(()=>{let n=0;__qa.scene.traverse(o=>{if(/village-player|player-location-arrow/.test(o.name)){o.visible=false;n++}});return n})()";
const cr = (P, u) => { const n = P.length - 1, s = Math.min(n - 1e-6, u * n), i = Math.floor(s), t = s - i, g = (k) => P[Math.max(0, Math.min(n, k))];
  return [0, 1, 2].map((a) => { const [p0, p1, p2, p3] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; return +(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)).toFixed(2); }); };
const plan = [{ eval: "__film.hour(17.8)" }, { eval: hide }, { run: 2 }];
plan.push({ shot: "map", cam: { pos: [10, 210, 40], target: [10, 0, 40.5], fov: 45, near: 1 } });
plan.push({ shot: "map_campus", cam: { pos: [15, 70, 40], target: [15, 0, 40.3], fov: 45, near: 1 } });
const paths = {
  s2: [[20, 2.2, 10], [20, 1.9, 23], [20, 1.6, 32], [20, 1.9, 42.5], [21.8, 2.3, 49], [20, 2.4, 56.5]],
  s11: [[47, 2, 21.7], [30, 2, 21.7], [14, 2, 21.7], [-1, 2, 22], [-2, 2.2, 36]],
  s1: [[-125, -10, 62], [-90, 3, 52], [-60, 3.5, 47.5], [-34, 2.5, 47.2], [-10, 2.5, 47.2], [1, 3, 50]],
  s10: [[2, 2.2, 36], [4.8, 1.8, 46], [4.82, 1.4, 53.6]],
};
for (const [k, P] of Object.entries(paths)) for (let i = 0; i < 6; i++) { const u = i / 5.3; plan.push({ shot: `${k}_${i}`, cam: { pos: cr(P, u), target: cr(P, Math.min(1, u + 0.12)).map((v, a) => a === 1 ? v - 0.2 : v), fov: 62, near: 0.2 } }); }
plan.setup = async (page) => { await page.evaluate(() => { window.requestIdleCallback = () => 0; __film.world("stanford"); __film.hour(17.8); }); await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 600000 }); };
plan.settle = 8000;
export default plan;
