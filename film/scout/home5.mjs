import { LIB } from "../shots/_home.mjs";
const st = "(() => { const g = __qa.game.getState(); return JSON.stringify({ panel: g.panel, paused: g.paused, req: g.travelRequest, world: g.world, scene: g.scene, ph: __qa.journey.phase, keys: Object.keys(g).filter(k => typeof g[k] !== 'function').join(',') }); })()";
export default [
  { eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500 }, { eval: st },
  { eval: "__home.hour(7.2); __home.warm(20); 1" }, { eval: st },
  { eval: "__home.ride(0.01).then(() => 'ok', (e) => String(e))" }, { eval: st },
];
