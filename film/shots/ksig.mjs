// ksig (bars 28-32, 223 frames at 30 fps = 446 at 60; one bar = 111.6). ONE shot, no cut:
//  f0-40    Inside the red pong cup looking straight up (the IN half of transition 7: the golf hole's dark is the
//           inside of the cup): the ball drops in past the lens, three faces lean over the mouth, the lens rises.
//  f24-104  As the lens reaches the rim it pitches one way from straight up to level (never back) while it keeps
//           rising to head height and starts forward, so the party comes up over the cup's rim between the faces.
//  f140-446 The same straight head-height line at constant speed through the packed party, between the sofa and the
//           card table, over the half wall and across the front lounge toward the exit arch, still inside and moving
//           at the out point. The paper letters KAPPA over SIGMA stand up over the front lounge one per sixteenth,
//           the last landing on the bar-3 downbeat; the lens passes under them. Bar 4: the room light strobes to
//           full white for 2 frames on each of the last 4 beats (transition 8).
// The heading never changes (the vertical plane of the run line); the path is one arc in that plane, from straight up
// to straight ahead.
// Film-only (lib/ksig.mjs): ceiling and walls on the cut-away sides, the island shown outside the arch, the crowd
// (the engine's own villager models), the ball, the inside of the cup, the cups in hands, the party light, the letters.
import { check } from "../harness/steady.mjs";
import { LETTERS, RISE } from "../harness/letters.mjs";
import { BEAT, frameFn, setupFn, stanfordNight, CLOSE_PARTY_ROOM, PARTY } from "./lib/ksig.mjs";
const frames = 446, EYE = 2.05; // head height of the crowd (people stand 2.35 tall beside this room's furniture)
const BAR3 = Math.round(8 * BEAT), BAR4 = Math.round(12 * BEAT); // 223, 335
const TGT = [6, 1.86, 4.5]; // rim of the front cup on the pong table
const C0 = [-8.4, EYE, -17], C1 = [-0.995, EYE, 15]; // by the bar -> in front of the exit arch; the line runs between the sofa and the card table
const unit = (a, b) => { const v = b.map((x, k) => x - a[k]), n = Math.hypot(...v); return v.map((x) => x / n); };
const dC = unit(C0, C1), table = [], rig = [];
const CUP = [C0[0] + 0.2 * dC[0], +(process.env.KSIG_RIM ?? 1.6), C0[2] + 0.2 * dC[2]]; // rim of the cup the lens is in, on the run line (see lib/ksig.mjs)
// Rise: constant 0.0113 m/frame from 0.45 under the rim (reached at f40), easing to a stop at head height. Forward:
// none until GO, then one constant acceleration to the run's speed at FULL; from there the lens is 1.25 m behind where
// the old cut-in run was at the same frame. Pitch: 90 -> 0 between TILT and LEVEL.
const RISE_V = 0.95 / 84, GO = 60, FULL = 140, TILT = 24, LEVEL = 104, RUN_V = Math.hypot(C1[0] - C0[0], C1[2] - C0[2]) / 362, SLOW = 60, Y_SLOW = CUP[1] - 0.45 + RISE_V * SLOW, STOP = (2 * (EYE - Y_SLOW)) / RISE_V;
for (let f = 0; f < frames + 8; f++) {
  const k = Math.min(1, Math.max(0, (f - SLOW) / STOP)), y = f < SLOW ? CUP[1] - 0.45 + RISE_V * f : Y_SLOW + RISE_V * STOP * (k - (k * k) / 2);
  const s = f < GO ? 0 : f < FULL ? (RUN_V * (f - GO) ** 2) / (2 * (FULL - GO)) : (RUN_V * (FULL - GO)) / 2 + RUN_V * (f - FULL);
  const u = Math.min(1, Math.max(0, (f - TILT) / (LEVEL - TILT))), pitch = (Math.PI / 2 - 0.002) * (1 - (u - (0.3 * Math.sin(2 * Math.PI * u)) / (2 * Math.PI)));
  const pos = [CUP[0] + dC[0] * s, y, CUP[2] + dC[2] * s], dir = [dC[0] * Math.cos(pitch), Math.sin(pitch), dC[2] * Math.cos(pitch)];
  const target = pos.map((v, i) => v + dir[i] * 8);
  table.push([...pos, ...target, 58, 0].map((v) => +v.toFixed(5))); rig.push({ pos, target, fov: 58, roll: 0 });
}
// the director's order is a 90 degree tilt inside this shot, so the pitch limit is raised from 40 to 90 deg/s
export const lint = { A: check(rig, 60, { pitchRate: 90 }, "ksig") };
export const cuts = [];
const cam = { table, near: +(process.env.KSIG_NEAR ?? 0.012), far: 3000 };
const toCup = (x, z) => Math.atan2(CUP[0] - x, CUP[2] - z);
// The crowd is staged as a party: groups of two to four turned to each other, at different distances on both sides of
// the run, some dancing, some talking with cups, two at the card table, two on the sofas. Nobody stands on the line.
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const people = [];
const add = (at, yaw, style, o = {}) => people.push({ at: at.map((v) => +v.toFixed(3)), yaw: +yaw.toFixed(3), style, off: o.off ?? Math.round(rnd() * 4) / 4, amp: o.amp ?? 0.8 + 0.25 * rnd(), tall: +(o.tall ?? 0.92 + 0.16 * rnd()).toFixed(3), lean: o.lean, seat: o.seat });
// a group round (cx, cz): members on a ring of radius rad starting at angle a0, each facing the middle
const group = (cx, cz, rad, a0, styles) => styles.forEach((style, k) => { const a = a0 + (k * 2 * Math.PI) / styles.length + (rnd() - 0.5) * 0.3, x = cx + rad * Math.sin(a), z = cz + rad * Math.cos(a); add([x, z], Math.atan2(cx - x, cz - z) + (rnd() - 0.5) * 0.4, style); });
// three bent over the cup the lens is in (at the start of the run); at the pong table the thrower and a friend at the far end, one watching from each side
for (const [x, z, off] of [[-0.9, 0.8, 0], [-0.9, -0.75, 0.5], [0.9, 0.8, 0.25]].map(([r, a, o]) => [CUP[0] + a * dC[0] + r * dC[2], CUP[2] + a * dC[2] - r * dC[0], o])) add([x, z], toCup(x, z), "lean", { off, amp: 1, tall: 1, lean: +(process.env.KSIG_LEAN ?? 0.35) }); // one either side just ahead, one behind on the left
add([6.5, 9.6], Math.PI, "throw", { off: 0, amp: 0.7, tall: 1 }); add([5.1, 9.8], Math.PI - 0.3, "up", { off: 0 }); add([8.3, 6.4], -1.9, "pump", { off: 0.5 }); add([3.6, 6.3], 1.5, "talk");
// common room
group(-4.6, -12.6, 0.8, 0.4, ["talk", "talk", "groove"]); // by the bean bags, right of the run
group(-9.3, -9.6, 1.0, 1.1, ["up", "pump", "groove"]); // dancing, left
group(-4.7, -7.0, 0.62, 0, ["talk", "talk"]); // a pair close on the right
add([3.51, -5.2], -Math.PI / 2, "sit", { tall: 1 }); add([2.2, -6.6], 0.9, "talk"); // sofa on the right: one sitting, one standing by
add([-3.4, -3.2], Math.PI / 2, "table", { tall: 1 }); add([1.0, -3.1], -Math.PI / 2, "table", { tall: 1 }); // across the card table from each other
add([-7.93, -3.0], Math.PI / 2, "sit", { tall: 1 }); // sofa on the left
group(-10.3, -14.6, 0.75, 0.9, ["groove", "up", "pump"]); // dancing right beside the start of the run, left
group(-5.4, -14.2, 0.6, 2.2, ["talk", "talk"]); // right beside the start, right
group(-12.6, -5.2, 0.8, 0.2, ["talk", "groove", "talk"]); // far left
group(-1.2, -10.2, 0.8, 1.7, ["up", "groove", "pump"]); // dancing, right, further in
group(-11.0, -1.2, 0.6, 0.6, ["talk", "talk"]); // far left, at the half wall
// front lounge
group(0.4, 10.6, 0.85, 0.7, ["pump", "up", "groove"]); // dancing, right, behind the letters
group(0.6, 4.2, 0.6, 0, ["talk", "talk"]); // a pair on the right
group(-7.4, 10.4, 0.75, 2.0, ["groove", "talk", "up"]); // left, behind the letters
group(-9.4, 4.2, 0.7, 1.4, ["talk", "talk", "groove"]); // far left of the lounge
group(1.2, 14.3, 0.6, 0.3, ["talk", "groove"]); // right, near the door
group(-5.7, 15.6, 0.6, 1.2, ["talk", "talk"]); // left, near the door
add([-5.52, 6.25], 0, "sit", { tall: 1, seat: 1.2 }); // on the lounge sofa, left
group(-3.4, 14.6, 0.6, 2.6, ["groove", "talk"]); // left, close
group(-1.2, 6.8, 0.8, 1.1, ["pump", "groove", "up"]); // dancing, left, past the half wall
group(-5.6, 3.4, 0.7, 0.4, ["pump", "up", "groove"]); // dancing, close on the right, between the half wall and the lounge sofa
for (const c of people) { const t = ((c.at[0] - C0[0]) * dC[0] + (c.at[1] - C0[2]) * dC[2]), px = C0[0] + dC[0] * t, pz = C0[2] + dC[2] * t, dist = Math.hypot(c.at[0] - px, c.at[1] - pz); if (dist < 0.85 && c.style !== "lean") throw new Error(`ksig: ${c.style} at ${c.at} is ${dist.toFixed(2)} from the run`); }
// The title is two lines of paper letters over the front lounge, KAPPA above SIGMA, centred on the run line and turned
// to face the oncoming lens, which passes under it. Each line stands on a paper strip (a pop-up book tab). Letter k of
// the ten starts at sixteenth k and takes RISE sixteenths, so the last lands on the bar-3 downbeat.
const T0 = BAR3 - (9 + RISE) * (BEAT / 4);
const TZ = +(process.env.KSIG_TZ ?? 5), TX = C0[0] + ((TZ - C0[2]) / dC[2]) * dC[0], TH = +(process.env.KSIG_TH ?? 0.95), TY = [3.55, 2.45], THEAD = Math.atan2(-dC[0], -dC[2]);
const title = `{ const strips = new THREE.Group(); strips.name = "film-ksig-strips"; strips.visible = false; __qa.scene.add(strips);
  ${JSON.stringify(TY)}.forEach((y, k) => { const W = window.__letters.add({ id: "ksig" + k, text: ["KAPPA", "SIGMA"][k], at: [${TX.toFixed(3)}, y, ${TZ}], heading: ${THEAD.toFixed(4)}, height: ${TH} });
    const m = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.04, 0.3), new THREE.MeshBasicMaterial({ color: 0xd8d2c4 })); m.position.set(${TX.toFixed(3)}, y - 0.02, ${TZ}); m.rotation.y = ${THEAD.toFixed(4)}; m.userData.noPop = true; strips.add(m); }); }`;
const party = PARTY({ people, cup: CUP, target: TGT, release: -60, land: -30, drop: 6, inCup: [0, Math.round(2 * BEAT)], fills: [[0, [dC[0], dC[2]]]], out: [1e8, 1e8 + 1], strobe: BAR4, key: (process.env.KSIG_KEY ?? "1.6,16,10").split(",").map(Number) });
const DBG = process.env.KSIG_DEBUG ?? ""; // diagnosis of renderer hangs: nocrowd | nolamp | hideN (crowd member N)
const dbg = [...DBG.matchAll(/hide(\d+)/g)].map((m) => `__party.batch.hide(${m[1]});`).join("") + (DBG.includes("nocrowd") ? "__party.batch.mesh.visible = false;" : "");
const live = `{ window.__party?.step(i, beat); ${dbg}
  { const s = (i - ${T0}) / ${BEAT / 4}; window.__letters.pop("ksig0", s); window.__letters.pop("ksig1", s - 5); const st = __qa.scene.getObjectByName("film-ksig-strips"); if (st) st.visible = s >= 0; }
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
  // village-weather, ambient-wildlife: the island's drifting weather motes and birds would cross the room
  pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM + party + LETTERS + title, hidden: ["player-location-arrow", "village-player", "village-weather", "ambient-wildlife"] }),
  frame: frameFn(cam, live),
};
