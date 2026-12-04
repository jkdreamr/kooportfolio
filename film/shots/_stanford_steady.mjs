// Stanford camera tables on the shared steady rig (film/harness/steady.mjs): level horizon, a straight line or
// one arc per shot, lens along the smoothed direction of travel. check() runs at import, so a shot that swings
// fails the build. s1 is a plumb drop (lens straight down, no roll) with one pull-out, so its pitch limit is relaxed.
import { steady, check, lint } from "../harness/steady.mjs";
const H = 8; // handle frames
const sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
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
// quad (228f): one straight line due south from the Oval's north end, over the red S and THE OVAL sign, between the
// entry lamps, under the Main Quad's entry arch, over the Quad fountain, at Memorial Church's front; the lens is held
// 8 deg up so the church's round emblem (20, 4.7, 57.9) sits in the upper middle of the frame at the end.
// Speed: 5.7 m/s to frame 164, one ramp (smoothstep, 40 frames) to the run's 15.2 m/s, held from frame 204 so both
// sides of the emblem join (frames 204-226) travel at the same speed.
const QV1 = (15.2 / 60), QA = 150, QR = 40, QL = 31.68, QF = 210, QV0 = (QL - QV1 * (QF - QA - QR) - QV1 * QR / 2) / (QA + QR / 2);
const qDist = (f) => { if (f <= QA) return QV0 * f; const r = Math.min(1, (f - QA) / QR), ramp = QV0 * r * QR + (QV1 - QV0) * QR * (r * r * r - r * r * r * r / 2); return QV0 * QA + ramp + QV1 * Math.max(0, f - QA - QR); };
// Finishing pass: the push now carries on to Memorial Church's dark slatted door (x 20, z about 58): past the fountain
// the line comes down from 2.6 m to 1.05 m and the 8 deg up-tilt levels out, so the door fills the lens on table
// frame 210 (z 57.68) at the run's 15.2 m/s. Speed 7.6 m/s to frame 150, one 40-frame ramp, held for the last 20.
const quad0 = steady([[20, 2.0, 26], [20, 2.0, 26 + QL]], { frames: QF, fov: 70, smooth: 0, pitch: 0, handles: 2, ease: (u) => qDist(u * QF) / QL });
const quad = quad0.map((c) => { const z = c.pos[2], y = 2.0 + 0.6 * sm(26, 50, z) - 1.55 * sm(51.5, 57, z), p = 0.14 * (1 - sm(51.5, 57, z));
  return { ...c, pos: [20, y, z], target: [20, y + Math.tan(p) * 8, z + 8] }; });
// run (202f): west along the frontage street over the villagers' heads at 3 m, then ONE arc left (26 m radius, 60 deg)
// past the basketball court, then straight on along the arc's tangent through the centre of the pond (POND -26,42,
// 12 x 8 m, water y 0.255), ending 1.8 m past the centre. Constant 15.2 m/s. Over the last 60 table frames the lens
// first rises from 3 m to 4.2 m (table frames 60-110, clearing the cafe parasol, stall roofs and a lamp head), then
// descends in one accelerating move (u^2) from 4.2 m to 0.6 m BELOW the water while the 7 deg down-tilt levels out; it
// crosses the near bank 24 table frames before the end and the surface about 6 before the end.
const RR = 26, RA = (60 * Math.PI) / 180, RX0 = 0.73, RXT = 10.23, RXS = 13.8, WATER_Y = 0.255, W11 = [[RX0 + RXS, 3.0, 21.7]];
for (let i = 0; i <= 24; i++) { const a = (i / 24) * RA; W11.push([RX0 - RR * Math.sin(a), 3.0, 21.7 + RR * (1 - Math.cos(a))]); }
W11.push([RX0 - RR * Math.sin(RA) - RXT * Math.cos(RA), 3.0, 21.7 + RR * (1 - Math.cos(RA)) + RXT * Math.sin(RA)]);
const RUN = 202, RD = 60, s11 = steady(W11, { frames: RUN, fov: 70, smooth: 0.06, pitch: 0.12, handles: 2 }).map((c, f) => {
  const u = Math.max(0, (f - (RUN - 1 - RD)) / RD), k = u * u, top = 3.0 + 1.2 * sm(60, 110, f), y = top - (top - WATER_Y + 0.6) * k;
  return { ...c, pos: [c.pos[0], y, c.pos[2]], target: [c.target[0], y - Math.tan(0.12 * (1 - k)) * 8, c.target[2]] };
});
// ground (224f + handles): the entry. Opens 1.6 m up on the lawn south of Hoover Tower, already moving at 14 m/s, the
// tower ahead and right of centre; ONE right-hand arc: north past the tower's west side (the lens tilts up its face
// once and the line climbs to 5.5 m), over the arts building roofs, down across the Oval, where the paper title stands.
// The heading only ever turns right (8 -> 26 -> 62 deg east of north). Speed 14 m/s, one ramp (frames 120-180) to 9 m/s.
const D2R = Math.PI / 180;
const gHead = (d) => (8 + 18 * sm(2, 20, d) + 36 * sm(33, 46, d)) * D2R, gY = (d) => 1.6 + 3.9 * sm(9, 23, d) - 4.0 * sm(33, 47, d);
const gTilt = (d) => (8 + 9 * sm(3, 17, d) - 21 * sm(17, 37, d) + 4 * sm(39, 47, d)) * D2R; // lens pitch, up positive
const GP = [[-3.5, 72]], GSTEP = 0.01; for (let d = 0; d < 52; d += GSTEP) { const h = gHead(d), q = GP[GP.length - 1]; GP.push([q[0] + Math.sin(h) * GSTEP, q[1] - Math.cos(h) * GSTEP]); }
const gDist = (f) => { const v0 = 14 / 60, v1 = 9 / 60, r = Math.max(0, Math.min(1, (f - 120) / 60)); return v0 * Math.min(f, 120) + (f > 120 ? 60 * (v0 * r + (v1 - v0) * (r * r * r - r * r * r * r / 2)) + v1 * Math.max(0, f - 180) : 0); };
const ground = Array.from({ length: 224 + H + 1 }, (_, f) => { const d = gDist(f), [x, z] = GP[Math.round(d / GSTEP)], h = gHead(d), y = gY(d), t = gTilt(d);
  return { pos: [x, y, z], target: [x + Math.sin(h) * 8, y + Math.tan(t) * 8, z - Math.cos(h) * 8], roll: 0, fov: 70 }; });
const S1_PITCH = 90; // the pull-out out of a vertical fall cannot stay under 40 deg/s without leaving the tower face
// The two picture passes of the exit: the lens port is taken as 0.9 m tall, reaching 0.5 m above the lens axis and
// 0.4 m below, so the surface takes four delivered frames to cross it (275-278). The upper part of the frame is the
// above pass (lens held 0.08 m above the water), the lower part the under pass (held 0.12 m below).
export const WATER = { y: WATER_Y, up: 0.5, down: 0.4 };
const clampY = (T, lo, hi) => T.map((c) => { const y = Math.max(lo, Math.min(hi, c.pos[1])), d = y - c.pos[1]; return { ...c, pos: [c.pos[0], y, c.pos[2]], target: [c.target[0], c.target[1] + d, c.target[2]] }; });
export const tables = { s12: ground, fall: flight, s1, s2, quad, s11, s11a: clampY(s11, WATER_Y + 0.08, 99), s11u: clampY(s11, -99, WATER_Y - 0.12) };
const dbg = (T) => T.map((c) => [Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]) * 57.3, Math.atan2(c.target[1] - c.pos[1], Math.hypot(c.target[0] - c.pos[0], c.target[2] - c.pos[2])) * 57.3]);
if (process.env.DBG) console.log(dbg(flight).filter((_, i) => i % 10 == 0).map((v, i) => i * 10 + ":" + v.map((x) => x.toFixed(0))).join(" "));
export const metrics = {
  s1: check(s1, 60, { pitchRate: S1_PITCH }, "s1"), s2: check(s2, 60, {}, "s2"),
  quad: check(quad, 60, {}, "quad"), s11: check(s11, 60, {}, "s11"), ground: check(ground, 60, {}, "ground"),
};
// The ambient plane (wildlife-plane) is hidden for the whole section: it read as a glitch drifting backwards in the dusk sky.
// Its own frame update sets the group visible again, so its meshes are hidden too.
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; if (o.name === "wildlife-plane") o.traverse((c) => { c.visible = false; }); })`;
// Frame function for render.mjs: the table is baked into page source; t is seconds, tables are 60 fps.
export const tableFrame = (table, { hour = "17.6", f0 = 0, fx = null } = {}) => ({
  // t may be a sub-frame time (render.mjs --subframes): the camera is interpolated between table frames and FX gets
  // (table frame of the output frame, fractional table frame); hour and hides follow the whole output frame.
  toString: () => `(() => { const FX = ${fx || "null"}; const T = ${JSON.stringify(table.map((c) => ({ pos: c.pos, target: c.target, roll: c.roll, fov: c.fov, near: 0.06 })))};
    const L = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u), at = (x) => { const i = Math.max(0, Math.min(T.length - 1, Math.floor(x + 1e-6))), j = Math.min(T.length - 1, i + 1), u = Math.max(0, Math.min(1, x - i)), a = T[i], b = T[j];
      return u < 1e-4 ? a : { pos: L(a.pos, b.pos, u), target: L(a.target, b.target, u), roll: a.roll + (b.roll - a.roll) * u, fov: a.fov + (b.fov - a.fov) * u, near: 0.06 }; };
    return (t, f, fps) => { const whole = Math.round((f / fps) * 60); if (window.__amb) for (const c of window.__amb) c.o[c.k] = c.s0 + t; __film.hour(${typeof hour === "string" ? hour : `(${hour.toString()})(whole / 60)`}); ${hide}; __film.cam = at(t * 60 - ${f0}); if (FX) FX(whole, t * 60); }; })()`,
});
if (process.argv[1]?.endsWith("_stanford_steady.mjs")) console.log(JSON.stringify(metrics), [0,30,56,80,100,120,140,160,180,200,223,260,300,334].map((f)=>f+":"+flight[f].pos.map((v)=>v.toFixed(1))).join(" | "));
