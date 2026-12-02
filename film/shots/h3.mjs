// h3: head height down the village street 2 m behind one real villager (the drummer, who walks west along the shop
// fronts at z -20.4 for the 5 s after the standard 20 s warm-up; film/scout/npc.mjs). The camera reads the villager's
// live position every frame and holds a fixed offset and a fixed heading: a straight line, no roll, no pan.
import { homeShot } from "./_home.mjs";
const frames = 223, WHO = "drummer", BACK = 2.0, UP = 1.75;
export default homeShot({
  id: "h3", frames, hours: [6.3, 6.7], near: 0.1, warm: 20,
  extraSetup: `const m = await import("/src/game/core/npcState.ts"); const e = m.activeNpcCrowd("home").find((x) => x.npc.id === "${WHO}"); if (!e) throw new Error("no ${WHO}"); window.__h3 = { a: e.actor, z: e.actor.z }`,
  extraFrame: `{ const a = window.__h3.a, z = window.__h3.z; window.__film.cam = { pos: [a.x + ${BACK}, ${UP}, z + 0.25], target: [a.x - 6, 0.95, z + 0.25], fov: 55, roll: 0 }; }`,
});
