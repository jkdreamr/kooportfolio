import { LIB } from "../shots/_home.mjs";
const info = `(() => { const j = __qa.journey, c = __qa.camera, V = c.position.constructor, g = __qa.game.getState(); const r = (a) => a.map(v => +v.toFixed(1)); const out = { w: g.world, ph: j.phase, p: +j.p.toFixed(3), veil: +j.veil.toFixed(2), cam: r(c.position.toArray()), fov: +c.fov.toFixed(0) };
  const d = new V(); c.getWorldDirection(d); out.dir = d.toArray().map(v => +v.toFixed(2));
  const root = __qa.scene.getObjectByName('in-world-journey'); out.cars = [];
  if (root) root.traverse(o => { if (o.isGroup && o.parent && o.parent.children.length >= 3 && o.parent.parent && o.parent.parent.parent === root) {} });
  const tc = __home.cars && __home.cars(); if (tc) out.cars = tc.map(r);
  return JSON.stringify(out); })()`;
const tree = `(() => { const root = __qa.scene.getObjectByName('in-world-journey'); const lines = []; const walk = (o, d) => { if (d > 4) return; lines.push(' '.repeat(d) + (o.name || o.type) + ' c' + o.children.length + (o.visible ? '' : ' hidden')); o.children.slice(0, 6).forEach(c => walk(c, d + 1)); }; if (root) walk(root, 0); return lines.join('|'); })()`;
const steps = [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 500, run: 5 },
  { eval: "__home.hour(7.4); __film.teleport(-33,-18); __film.run(10); __film.journey('stanford','train'); 1" },
  { wait: 2000, run: 10 }, { wait: 1000, run: 10 },
  { eval: "(() => { let i = 0; __home.skip = true; while (__qa.journey.phase !== 'ride' && i < 600) { __film.step(1000/30); i++; } __home.skip = false; __qa.journey.seek = 0; return i + ' ' + __qa.journey.phase; })()" },
  { eval: tree },
];
for (let i = 0; i <= 47; i++) {
  const p = i / 100;
  steps.push({ eval: `__qa.journey.seek = ${p}; __film.cam = null; 1`, run: 1 }, { eval: info });
  if (i % 3 === 0) steps.push({ shot: "p" + String(i).padStart(2, "0") });
}
export default steps;
