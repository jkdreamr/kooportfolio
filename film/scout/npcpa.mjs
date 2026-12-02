// Where the reader villager is over time: after homeShot's 20 s warm-up, stepped undrawn at 30 fps for 90 s, logged every 0.2 s.
import { LIB } from "../shots/_home.mjs";
const track = `(async () => { const m = await import("/src/game/core/npcState.ts"); const home = window.__home, film = window.__film; const e = m.activeNpcCrowd("home").find((e) => e.npc.id === "reader");
  home.warm(20); const out = []; home.skip = true;
  for (let i = 0; i <= 450; i++) { out.push([+e.actor.x.toFixed(2), +e.actor.z.toFixed(2)]); for (let k = 0; k < 6; k++) film.step(1000 / 30); }
  home.skip = false; return "NPC" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); __home.hidePlayer = true; __home.hour(6.2); 1" }, { wait: 1500, run: 5 }, { eval: track }];
