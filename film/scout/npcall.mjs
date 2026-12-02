// All Home villagers: position every 0.5 s for 60 s after the 20 s warm-up, to find who walks where (straight legs, heading, speed).
import { LIB } from "../shots/_home.mjs";
const track = `(async () => { const m = await import("/src/game/core/npcState.ts"); const home = window.__home, film = window.__film; const es = m.activeNpcCrowd("home");
  home.warm(20); const out = {}; home.skip = true;
  for (let i = 0; i <= 120; i++) { for (const e of es) (out[e.npc.id] ||= []).push([+e.actor.x.toFixed(2), +e.actor.z.toFixed(2)]); for (let k = 0; k < 15; k++) film.step(1000 / 30); }
  home.skip = false; return "NPC" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500, run: 5 }, { eval: track }];
