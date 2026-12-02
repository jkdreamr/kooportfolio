// ksig (bars 28-32, 223 frames at 30 fps = 446 at 60). Three shots, straight cuts on the kick:
//  A  f0-56    over the thrower's shoulder: the ball leaves the hand and the lens chases it down the pong table
//              into a cup (one straight line, constant speed).
//  B  f56-112  inside the cup looking straight up: the ball drops in past the lens, three faces lean over the
//              mouth, the lens rises out between them (one straight line, constant speed).
//  C  f112-446 one straight head-height line at constant speed through the dancing crowd: from the TV corner, over
//              the card table, through the Common Room doorway, across the front lounge and out through the house's
//              real exit arch into the night sky over the island.
// Film-only (lib/ksig.mjs): ceiling and walls on the cut-away sides, the island shown outside the arch, the crowd
// (the engine's own villager models), the ball, the inside of the cup, the party light.
import { check } from "../harness/steady.mjs";
import { BEAT, frameFn, setupFn, stanfordNight, CLOSE_PARTY_ROOM, PARTY } from "./lib/ksig.mjs";
const frames = 446, EYE = 2.05; // head height of the crowd (people stand 2.35 tall beside this room's furniture)
const CUT1 = Math.round(2 * BEAT), CUT2 = Math.round(4 * BEAT); // 56, 112
const TGT = [6, 1.86, 4.5]; // rim of the front cup on the table
const CUP = [6, 1.0, 2.7]; // rim of the cup the lens is in (see lib/ksig.mjs)
const A0 = [6.76, 3.2, 10.15], A1 = [6.0, 1.94, 4.5]; // behind the throwing hand -> the mouth of the table cup
const C0 = [-2.5, EYE, -17], C1 = [0.48, EYE, 26.3]; // TV corner -> 7 past the exit arch (0, 19.3)
const lerp = (a, b, u) => a.map((v, k) => v + (b[k] - v) * u), unit = (a, b) => { const v = b.map((x, k) => x - a[k]), n = Math.hypot(...v); return v.map((x) => x / n); };
const dA = unit(A0, A1), dC = unit(C0, C1), table = [], rig = [];
for (let f = 0; f < frames + 8; f++) {
  let pos, dir;
  if (f < CUT1) { pos = lerp(A0, A1, f / CUT1); dir = dA; }
  else if (f < CUT2) { pos = [CUP[0], CUP[1] - 0.45 + ((2.0 - (CUP[1] - 0.45)) * (f - CUT1)) / (CUT2 - CUT1), CUP[2]]; dir = [dC[0] * 0.002, 1, dC[2] * 0.002]; }
  else { pos = lerp(C0, C1, (f - CUT2) / (frames - CUT2)); dir = dC; }
  const target = pos.map((v, k) => v + dir[k] * 8);
  table.push([...pos, ...target, 58, 0].map((v) => +v.toFixed(5))); rig.push({ pos, target, fov: 58, roll: 0 });
}
export const lint = { A: check(rig.slice(0, CUT1), 60, undefined, "ksig-A"), B: check(rig.slice(CUT1, CUT2), 60, undefined, "ksig-B"), C: check(rig.slice(CUT2), 60, undefined, "ksig-C") };
export const cuts = [CUT1, CUT2];
const cam = { table, near: +(process.env.KSIG_NEAR ?? 0.012), far: 3000 };
const r = [-dC[2], dC[0]], on = (s, o) => [C0[0] + (C1[0] - C0[0]) * s + r[0] * o, C0[2] + (C1[2] - C0[2]) * s + r[1] * o], back = Math.atan2(-dC[0], -dC[2]); // back: facing the oncoming lens
const toCup = (x, z) => Math.atan2(CUP[0] - x, CUP[2] - z);
const people = [
  // at the pong table: three bent over the cup, the thrower and a friend at the far end, one at the side
  [[4.96, 2.1], toCup(4.96, 2.1), "lean", 0, 1, 0.55], [[6.21, 1.52], toCup(6.21, 1.52), "lean", 0.5, 1, 0.55], [[7.18, 2.49], toCup(7.18, 2.49), "lean", 0.25, 1, 0.55],
  [[6.5, 9.6], Math.PI, "throw", 0, 0.7], [[5.1, 9.8], Math.PI - 0.3, "up", 0, 1], [[8.3, 6.4], -1.9, "pump", 0.5, 1],
  // along the run, within about a metre of the lens on both sides
  [on(0.139, 1.0), back - 0.7, "up", 0.5, 1], [on(0.17, -1.0), back + 0.7, "groove", 0, 0.9], [on(0.23, 1.0), back - 0.8, "pump", 0.5, 1], [on(0.27, -1.0), back + 0.6, "up", 0, 1],
  [[-3.7, -3.1], back - 1.0, "groove", 0.5, 0.9], [[1.0, -3.3], back + 1.0, "up", 0, 1], // either side of the card table
  [on(0.38, 1.0), back - 0.6, "pump", 0.5, 1], [on(0.47, -1.05), back + 0.8, "up", 0, 1], [on(0.53, 1.0), back - 0.7, "groove", 0.5, 0.9], [on(0.6, -1.0), back + 0.7, "pump", 0, 1],
  [on(0.66, 1.0), back - 0.8, "up", 0.5, 1], [on(0.72, -1.0), back + 0.6, "groove", 0, 0.9], [on(0.77, 1.05), back - 0.7, "up", 0.5, 1], [on(0.8, -1.0), back + 0.8, "pump", 0, 1],
].map(([at, yaw, style, off, amp, lean]) => ({ at: at.map((v) => +v.toFixed(3)), yaw: +yaw.toFixed(3), style, off, amp, lean }));
// frame at which the lens passes the exit arch (z = 19.3): the party light gives way to the island's night light
const EXIT = CUT2 + ((19.3 - C0[2]) / (C1[2] - C0[2])) * (frames - CUT2);
const party = PARTY({ people, cup: CUP, target: TGT, release: 4, land: 50, drop: CUT1 + 2, inCup: [CUT1, CUT2], fills: [[0, [dA[0], dA[2]]], [CUT2, [dC[0], dC[2]]]], out: [Math.round(EXIT - 6), Math.round(EXIT + 14)] });
const DBG = process.env.KSIG_DEBUG ?? ""; // diagnosis of renderer hangs: nocrowd | nolamp | hideN (crowd member N)
const dbg = [...DBG.matchAll(/hide(\d+)/g)].map((m) => `__party.batch.hide(${m[1]});`).join("") + (DBG.includes("nocrowd") ? "__party.batch.mesh.visible = false;" : "");
const live = `{ window.__party?.step(i, beat); ${dbg}
  const h = Math.floor((i + 0.5) / (beat / 2)); if (${!DBG.includes("nolamp")}) for (const p of __qa.interactables()) if (p.kind === "lamp" && p.on !== (h % 2 === 0)) __qa.roomLife.use(p.id); }`;
export default {
  id: "ksig",
  frames,
  preroll: 2,
  setup: async (page) => {
    await stanfordNight(page);
    await page.evaluate(() => __film.go("kappa"));
    await page.waitForFunction(() => window.__qa?.roomLife?.roomId && window.__qa.interactables?.().length > 5, null, { timeout: 600000 });
    await page.waitForTimeout(10000);
    // The white "not found yet" hint sparkles over every prop are site UI: mark the room's props as found.
    await page.evaluate(async () => {
      const m = await import("/src/game/core/discoveries.ts");
      const found = { ...m.useDiscoveries.getState().found };
      for (const p of __qa.interactables()) found[`${__qa.roomLife.roomId}:${p.id}`] = true;
      m.useDiscoveries.setState({ found });
    });
  },
  pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM + party, hidden: ["player-location-arrow", "village-player"] }),
  frame: frameFn(cam, live),
};
