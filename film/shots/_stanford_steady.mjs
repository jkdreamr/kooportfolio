// Stanford camera tables on the shared steady rig (film/harness/steady.mjs): level horizon, a straight line or
// one arc per shot, lens along the smoothed direction of travel. check() runs at import, so a shot that swings
// fails the build. s1 is a plumb drop (lens straight down, no roll) with one pull-out, so its pitch limit is relaxed.
import { steady, check, lint } from "../harness/steady.mjs";
const H = 8; // handle frames
// s1+s2 are ONE flight (335 frames, one table, split at the cut frame 223, so position, heading and speed match):
// a plumb drop for 2 beats (56 frames) 0.45 m off Hoover Tower's door face (face at z 55.03), lens straight down. The
// face is 12.3 m tall with one slit window and the tree emblem, so the drop starts just above its ledge (12.6 m) and
// runs at a constant 6.3 m/s, which keeps the stone, the slit and the emblem streaking through the lower part of
// frame for all 56 frames; one pull-out on a 5.4 m vertical arc, during which the speed eases once up to 9 m/s;
// straight through the alley between the arts building and the Quad's west wing (widened film-only, see alleyFix);
// then one arc right, low across the Oval past the red S. No roll.
// LEAD frames of the same vertical line are built before frame 0 and dropped, so frame 0 is already moving.
const S1 = 223, S2 = 112, LEAD = 40, DROP = 56, V0 = 0.105, V1 = 0.15, RAMP = 70; // metres per 60 fps frame (6.3 and 9 m/s); the ease lasts RAMP frames from the end of the drop
const R = 5.4, AZ = (15 * Math.PI) / 180, TOP = [5.4085, 1.3 + R + DROP * V0, 54.58], hx = Math.sin(AZ), hz = -Math.cos(AZ);
const WAY = [[TOP[0], TOP[1] + LEAD * V0, TOP[2]]];
for (let i = 0; i <= 24; i++) { const a = (i / 24) * (Math.PI / 2), h = R * (1 - Math.cos(a)); WAY.push([TOP[0] + hx * h, 1.3 + R - R * Math.sin(a), TOP[2] + hz * h]); }
WAY[1] = [WAY[1][0] + hx * 0.004, WAY[1][1], WAY[1][2] + hz * 0.004]; // keeps the straight-down heading defined (screen up = away from the tower)
WAY.push([9.2, 1.3, 40.5], [11.5, 1.3, 37.0], [14.8, 1.4, 33.5], [19.8, 1.35, 30.9], [29.1, 1.5, 28.0]);
const wayLen = WAY.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - WAY[i][k])), 0);
const DIST = [0]; // metres travelled by frame: V0 through the lead and the drop, one smoothstep ease to V1, then V1
while (DIST[DIST.length - 1] < wayLen) { const u = Math.max(0, Math.min(1, (DIST.length - 1 - LEAD - DROP) / RAMP)); DIST.push(DIST[DIST.length - 1] + V0 + (V1 - V0) * u * u * (3 - 2 * u)); }
const NF = DIST.length - 1, ease = (u) => { const x = Math.min(NF, u * NF), i = Math.min(NF - 1, Math.floor(x)); return (DIST[i] + (DIST[i + 1] - DIST[i]) * (x - i)) / DIST[NF]; };
const flight = steady(WAY, { frames: NF, fov: 70, smooth: 0.38, handles: 0, ease }).slice(LEAD, LEAD + S1 + S2 + H + 1);
if (flight.length < S1 + S2 + H + 1) throw new Error("s1+s2 path too short for 335 frames + handles: " + flight.length);
const s1 = flight.slice(0, S1 + H + 1), s2 = flight.slice(S1);
// s10a: straight at the tower's real door. s10b: one straight line across the vault, above the bench and the floor coins to the chest's gold.
export const DOOR_FRAMES = 44;
const s10a = steady([[4.82, 1.2, 47.7], [4.82, 1.2, 54.45]], { frames: DOOR_FRAMES, fov: 70, smooth: 0, handles: 2 }); // ends with the dark doorway filling most of the frame; the vault half starts in the dark passage 5 frames from its mouth
// starts at z 12.0, inside the doorway: from the passage (z 15.2) the door jambs crossed both frame edges as striped wedges
const s10b = steady([[0, 1.62, 12.0], [0, 2.6, -0.6]], { frames: 122 - DOOR_FRAMES, fov: 70, smooth: 0, pitch: 0.3, handles: H });
// s11: one straight run west along the frontage street, over the villagers, then ONE arc down (9.5 m radius, to 35 deg)
// and a straight dive into the film-only fountain basin at [19.8, 21.7]: the lens is under the water surface (y 0.42) by
// 60 fps frame 102, so 30 fps frames 51-55 are flat water colour (a 5-frame fill). Constant 15.1 m/s throughout.
const S11_V = 28 / 111, DIVE = (35 * Math.PI) / 180, RD = 9.5, SURF = [19.8, 0.42, 21.7];
const lineX = (2.6 - RD * (1 - Math.cos(DIVE)) - SURF[1]) / Math.tan(DIVE), arcX0 = SURF[0] + lineX + RD * Math.sin(DIVE); // where the arc starts
const W11 = [[arcX0 + (101 * S11_V - RD * DIVE - lineX / Math.cos(DIVE)), 2.6, 21.7]];
for (let i = 0; i <= 16; i++) { const a = (i / 16) * DIVE; W11.push([arcX0 - RD * Math.sin(a), 2.6 - RD * (1 - Math.cos(a)), 21.7]); }
W11.push([SURF[0] - 6 * Math.cos(DIVE), SURF[1] - 6 * Math.sin(DIVE), 21.7]);
const L11 = W11.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - W11[i][k])), 0);
const s11 = steady(W11, { frames: Math.round(L11 / S11_V), fov: 70, smooth: 0.06, pitch: 0, handles: 0 }).slice(0, 111 + H + 1);
const S1_PITCH = 90; // the pull-out out of a vertical fall cannot stay under 40 deg/s without leaving the tower face
export const tables = { s12: flight, s1, s2, s10a, s10b, s11 };
const dbg = (T) => T.map((c) => [Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]) * 57.3, Math.atan2(c.target[1] - c.pos[1], Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2])) * 57.3]);
if (process.env.DBG) console.log(dbg(flight).filter((_, i) => i % 10 == 0).map((v, i) => i * 10 + ":" + v.map((x) => x.toFixed(0))).join(" "));
export const metrics = {
  s1: check(s1, 60, { pitchRate: S1_PITCH }, "s1"), s2: check(s2, 60, {}, "s2"),
  s10a: check(s10a, 60, {}, "s10a"), s10b: check(s10b, 60, {}, "s10b"), s11: check(s11, 60, { pitchRate: S1_PITCH }, "s11"),
};
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })`;
// Frame function for render.mjs: the table is baked into page source; t is seconds, tables are 60 fps.
export const tableFrame = (table, { hour = "17.6", f0 = 0, fx = null } = {}) => ({
  toString: () => `(() => { const FX = ${fx || "null"}; const T = ${JSON.stringify(table.map((c) => ({ pos: c.pos, target: c.target, roll: c.roll, fov: c.fov, near: 0.06 })))}; return (t) => { __film.hour(${typeof hour === "string" ? hour : `(${hour.toString()})(t)`}); ${hide}; __film.cam = T[Math.max(0, Math.min(T.length - 1, Math.round(t * 60) - ${f0}))]; if (FX) FX(Math.round(t * 60)); }; })()`,
});
if (process.argv[1]?.endsWith("_stanford_steady.mjs")) console.log(JSON.stringify(metrics), [0,30,56,80,100,120,140,160,180,200,223,260,300,334].map((f)=>f+":"+flight[f].pos.map((v)=>v.toFixed(1))).join(" | "));
