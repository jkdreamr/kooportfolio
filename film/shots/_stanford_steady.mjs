// Stanford camera tables on the shared steady rig (film/harness/steady.mjs): level horizon, a straight line or
// one arc per shot, lens along the smoothed direction of travel. check() runs at import, so a shot that swings
// fails the build. s1 is a plumb drop (lens straight down, no roll) with one pull-out, so its pitch limit is relaxed.
import { steady, check, lint } from "../harness/steady.mjs";
const H = 8; // handle frames
// s1+s2 are ONE flight (335 frames, one table, split at the cut frame 223, so position, heading and speed match):
// a plumb drop for 2 beats (56 frames) 0.45 m off Hoover Tower's door face (face at z 55.03), lens straight down so the
// stone, the slit window and the tree emblem streak through the lower half of frame; one pull-out on a 7.5 m vertical
// arc; straight through the alley between the arts building and the Quad's west wing; then one arc right between two
// palms and low across the Oval past the red S. Constant speed throughout; no roll.
// LEAD frames of the same vertical line are built before frame 0 and dropped, so frame 0 is already at cruise speed.
const S1 = 223, S2 = 112, LEAD = 40, DROP = 56, PER = 0.15; // metres per 60 fps frame (9 m/s)
const R = 7.5, AZ = (18 * Math.PI) / 180, TOP = [5.4085, 1.3 + R + DROP * PER, 54.58], hx = Math.sin(AZ), hz = -Math.cos(AZ);
const WAY = [[TOP[0], TOP[1] + LEAD * PER, TOP[2]]];
for (let i = 0; i <= 24; i++) { const a = (i / 24) * (Math.PI / 2), h = R * (1 - Math.cos(a)); WAY.push([TOP[0] + hx * h, 1.3 + R - R * Math.sin(a), TOP[2] + hz * h]); }
WAY[1] = [WAY[1][0] + hx * 0.004, WAY[1][1], WAY[1][2] + hz * 0.004]; // keeps the straight-down heading defined (screen up = away from the tower)
WAY.push([9.6, 1.3, 40.5], [11.5, 1.3, 37.0], [14.8, 1.4, 33.5], [19.8, 1.35, 30.9], [29.1, 1.5, 28.0]);
const wayLen = WAY.slice(1).reduce((n, p, i) => n + Math.hypot(...p.map((v, k) => v - WAY[i][k])), 0);
const flight = steady(WAY, { frames: Math.round(wayLen / PER), fov: 70, smooth: 0.38, handles: 0 }).slice(LEAD, LEAD + S1 + S2 + H + 1);
if (flight.length < S1 + S2 + H + 1) throw new Error("s1+s2 path too short for 335 frames + handles: " + flight.length);
const s1 = flight.slice(0, S1 + H + 1), s2 = flight.slice(S1);
// s10a: straight at the tower's real door. s10b: one straight line across the vault, above the bench and the floor coins to the chest's gold.
export const DOOR_FRAMES = 44;
const s10a = steady([[4.82, 1.2, 47.7], [4.82, 1.2, 54.45]], { frames: DOOR_FRAMES, fov: 70, smooth: 0, handles: 2 }); // ends with the dark doorway filling most of the frame; the vault half starts in the dark passage 5 frames from its mouth
const s10b = steady([[0, 1.45, 15.2], [0, 2.6, -0.6]], { frames: 112 - DOOR_FRAMES, fov: 70, smooth: 0, pitch: 0.3, handles: H });
// s11: one straight run west along the frontage street, over the villagers.
const s11 = steady([[46, 2.6, 21.7], [18, 2.6, 21.7]], { frames: 111, fov: 70, smooth: 0, pitch: 0.1, handles: H });
const S1_PITCH = 90; // the pull-out out of a vertical fall cannot stay under 40 deg/s without leaving the tower face
export const tables = { s12: flight, s1, s2, s10a, s10b, s11 };
const dbg = (T) => T.map((c) => [Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]) * 57.3, Math.atan2(c.target[1] - c.pos[1], Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2])) * 57.3]);
if (process.env.DBG) console.log(dbg(flight).filter((_, i) => i % 10 == 0).map((v, i) => i * 10 + ":" + v.map((x) => x.toFixed(0))).join(" "));
export const metrics = {
  s1: check(s1, 60, { pitchRate: S1_PITCH }, "s1"), s2: check(s2, 60, {}, "s2"),
  s10a: check(s10a, 60, {}, "s10a"), s10b: check(s10b, 60, {}, "s10b"), s11: check(s11, 60, {}, "s11"),
};
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })`;
// Frame function for render.mjs: the table is baked into page source; t is seconds, tables are 60 fps.
export const tableFrame = (table, { hour = "17.6", f0 = 0, fx = null } = {}) => ({
  toString: () => `(() => { const FX = ${fx || "null"}; const T = ${JSON.stringify(table.map((c) => ({ pos: c.pos, target: c.target, roll: c.roll, fov: c.fov, near: 0.06 })))}; return (t) => { __film.hour(${typeof hour === "string" ? hour : `(${hour.toString()})(t)`}); ${hide}; __film.cam = T[Math.max(0, Math.min(T.length - 1, Math.round(t * 60) - ${f0}))]; if (FX) FX(Math.round(t * 60)); }; })()`,
});
if (process.argv[1]?.endsWith("_stanford_steady.mjs")) console.log(JSON.stringify(metrics), [0,30,56,80,100,120,140,160,180,200,223,260,300,334].map((f)=>f+":"+flight[f].pos.map((v)=>v.toFixed(1))).join(" | "));
