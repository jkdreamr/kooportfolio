// Villagers near the street-run line (rs) during the shot: after rs's warm-up (20 s + EXTRA s stepped undrawn), every 8 frames (30 fps) for 96 frames.
import { LIB } from "../shots/_home.mjs";
import { EXTRA } from "../shots/rs.mjs";
const track = `(async () => { const m = await import("/src/game/core/npcState.ts"); const home = window.__home, film = window.__film; const es = m.activeNpcCrowd("home");
  home.warm(20); const out = {}; home.skip = true; for (let i = 0; i < ${EXTRA} * 30; i++) film.step(1000 / 30);
  for (let i = 0; i <= 12; i++) { for (const e of es) (out[e.npc.id] ||= []).push([+e.actor.x.toFixed(2), +e.actor.z.toFixed(2)]); for (let k = 0; k < 8; k++) film.step(1000 / 30); }
  home.skip = false; return "NPC" + JSON.stringify(out); })()`;
export default [{ eval: LIB }, { eval: "__qa.game.setState({ panel: 'none' }); 1" }, { wait: 1500, run: 5 }, { eval: track }];
