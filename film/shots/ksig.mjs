// ksig, ring chain v3 (film/RINGS.md): bars 28-32, 223 frames at 30 fps, IN black, OUT black.
// IN: black is the bottom of a red pong cup on the pong table. The lens looks straight up and rises at constant speed:
// the mouth of the cup grows from a dot at frame centre, with faces, hands and party light over it; the ball is thrown
// and drops in onto the lens on the second kick. Out of the cup, on the fourth kick, one whip (90 deg of pitch in 7 frames) brings the lens
// level, and ONE straight head-height line runs at constant speed through the dancing crowd, through the Pong Room
// doorway and across the lounge to the speaker stack by the record cabinet, into the centre of the cone until black
// fills the frame.
// Film-only (lib/ksig.mjs): ceiling and walls on the cut-away sides, the crowd (the engine's own villager models), the
// ball, the inside of the cup, the speaker stack, the party light.
import { check } from "../harness/steady.mjs";
import { BEAT, frameFn, setupFn, stanfordNight, CLOSE_PARTY_ROOM, PARTY } from "./lib/ksig.mjs";
const frames = 446, EYE = 2.05; // head height of the crowd (people stand 2.35 tall beside this room's furniture)
const CUP = [6, 1.0, 2.7], END = [-15.4, EYE, 15.0]; // the cup's rim, just off the end of the pong table; the speaker's head-height cone
const UP = +(process.env.KSIG_UP ?? 84), WHIP = 7, GO = UP + WHIP; // the whip starts on the fourth kick (KSIG_UP: a longer rise) // frames looking up; the whip; the level run starts
const dx = END[0] - CUP[0], dz = END[2] - CUP[2], len = Math.hypot(dx, dz), d = [dx / len, dz / len], r = [-d[1], d[0]];
const Y0 = CUP[1] - 0.88, vUp = (EYE - Y0) / GO, vGo = (len + 0.55) / (frames - GO); // ends 0.55 past the cap, inside the black
const table = [], rig = [];
for (let f = 0; f < frames + 8; f++) {
  const sm = (u) => u * u * (3 - 2 * u), w = Math.max(0, Math.min(1, (f - UP) / WHIP)), pitch = (Math.PI / 2 - 0.002) * (1 - sm(w));
  const g = Math.max(0, f - GO), pos = [CUP[0] + d[0] * vGo * g, Math.min(EYE, Y0 + vUp * f), CUP[2] + d[1] * vGo * g];
  const target = [pos[0] + d[0] * Math.cos(pitch) * 8, pos[1] + Math.sin(pitch) * 8, pos[2] + d[1] * Math.cos(pitch) * 8];
  table.push([...pos, ...target, 58, 0].map((v) => +v.toFixed(5))); rig.push({ pos, target, fov: 58, roll: 0 });
}
// the steady rule holds on each side of the whip: a straight rise, then a straight level line
export const lint = { up: check(rig.slice(0, UP), 60, undefined, "ksig-up"), run: check(rig.slice(GO + 1), 60, undefined, "ksig-run") };
export const whip = { from: UP, to: GO, deg: 90, axis: "pitch" };
const cam = { table, near: +(process.env.KSIG_NEAR ?? 0.012), far: 3000 };
const on = (s, o) => [CUP[0] + dx * s + r[0] * o, CUP[2] + dz * s + r[1] * o], back = Math.atan2(-d[0], -d[1]); // back: facing the oncoming lens
const toCup = (x, z) => Math.atan2(CUP[0] - x, CUP[2] - z);
const LAND = Math.round(BEAT), RELEASE = 0; // the ball leaves the hand on the first frame and reaches the cup on the second kick
const people = [
  // round the cup: three bent over it, the thrower and a friend at the far end of the table
  [[4.96, 2.1], toCup(4.96, 2.1), "lean", 0, 1, 0.55], [[6.21, 1.52], toCup(6.21, 1.52), "lean", 0.5, 1, 0.55], [[7.18, 2.49], toCup(7.18, 2.49), "lean", 0.25, 1, 0.55],
  [[6.5, 9.6], Math.PI, "throw", 0, 0.7], [[5.1, 9.8], Math.PI - 0.3, "up", 0, 1], [[8.2, 6.6], -1.9, "pump", 0.5, 1],
  // along the run, within about a metre of the lens on both sides
  [on(0.075, -1.0), back + 0.7, "up", 0.5, 1], [on(0.24, 1.0), back - 0.7, "groove", 0, 0.9], [on(0.3, -1.0), back + 0.8, "pump", 0.5, 1], [on(0.37, 1.05), back - 0.6, "up", 0, 1],
  [on(0.43, -0.95), back + 0.7, "groove", 0.5, 0.9], [on(0.5, -1.1), back + 0.9, "up", 0, 1], [on(0.58, -1.0), back + 0.6, "pump", 0.5, 1], [on(0.66, 1.0), back - 0.8, "up", 0, 1],
  [on(0.72, -1.0), back + 0.8, "groove", 0.5, 0.9], [on(0.78, 1.0), back - 0.7, "pump", 0, 1], [on(0.84, -1.0), back + 0.9, "up", 0.5, 1], [on(0.9, 1.0), back - 0.6, "groove", 0, 0.9],
  // at the record cabinet
  [[-11.8, 15.6], back + 0.5, "pump", 0.5, 1], [on(0.955, -1.15), back + 1.0, "up", 0, 1],
].map(([at, yaw, style, off, amp, lean]) => ({ at: at.map((v) => +v.toFixed(3)), yaw: +yaw.toFixed(3), style, off, amp, lean }));
// black card: full for the first and last two 30 fps frames, clear in between
const DBG = process.env.KSIG_DEBUG ?? ""; // diagnosis of renderer hangs: nocrowd | nolamp | noshadow | hideN (crowd member N) | nudgeN (move member N 3 cm)
const dbg = [...DBG.matchAll(/nudge(\d+)/g)].map((m) => `{ const c = __party.spec[${m[1]}]; c.at0 ??= c.at[0]; c.at[0] = c.at0 + 0.03; }`).join("") + [...DBG.matchAll(/hide(\d+)/g)].map((m) => `__party.batch.hide(${m[1]});`).join("") + (DBG.includes("nocrowd") ? "__party.batch.mesh.visible = false;" : "") + (DBG.includes("noshadow") ? "__qa.gl.shadowMap.enabled = false; __qa.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });" : "");
const live = `{ const K = (window.__ksig ??= {}); K.k = i < 4 || i >= ${frames - 4} ? 0 : Math.min(1, (i - 3) / 8); window.__party?.step(i, beat); ${dbg}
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
  pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM + PARTY({ people, cup: CUP, release: RELEASE, land: LAND, speaker: { at: END, dir: d }, upTo: GO }), hidden: ["player-location-arrow", "village-player"] }),
  frame: frameFn(cam, live),
};
