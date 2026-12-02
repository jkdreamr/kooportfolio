// Stanford camera tables on the shared steady rig (film/harness/steady.mjs): level horizon, a straight line or
// one arc per shot, lens along the smoothed direction of travel. check() runs at import, so a shot that swings
// fails the build. s1 is the one allowed exception: the fall rolls once, slowly, one way, and pitches out.
import { steady, check, lint } from "../harness/steady.mjs";
const H = 8; // handle frames
// One ease for s1: fast in the fall, slower in the glide (speed ratio 3:1), never stops.
const brake = (u) => 1.5 * u - 0.5 * u * u;
const s1 = steady([[7.0, 52, 59.5], [7.7, 5, 53.5], [8.5, 1.3, 47.5], [8.5, 1.3, 41.5], [8.6, 1.5, 35]],
  { frames: 223, fov: 70, smooth: 0.75, ease: brake, handles: H });
// the single slow roll: 80 degrees at the top, unwinding one way to level by frame 150
s1.forEach((c, f) => { const u = Math.min(1, f / 150); c.roll = (80 * (1 - u * u * (3 - 2 * u)) * Math.PI) / 180; });
// s2: straight down the east Quad arcade toward the Oval, one arc right as it bursts out past the red S.
const s2 = steady([[27.85, 1.1, 49], [27.85, 1.1, 37.5], [22.1, 1.7, 30.1]], { frames: 112, fov: 70, smooth: 0.33, handles: H });
// s10a: straight at the tower's real door. s10b: one straight line across the vault, above the bench and the floor coins to the chest's gold.
export const DOOR_FRAMES = 40;
const s10a = steady([[1.2, 1.4, 45], [4.82, 1.0, 54.42]], { frames: DOOR_FRAMES, fov: 70, smooth: 0.2, handles: 2 });
const s10b = steady([[6.4, 1.7, 11.5], [0.2, 2.1, -2.6]], { frames: 112 - DOOR_FRAMES, fov: 70, smooth: 0.2, pitch: 0.3, handles: H });
// s11: one straight run west along the frontage street, over the villagers.
const s11 = steady([[46, 2.3, 21.7], [18, 2.1, 21.7]], { frames: 111, fov: 70, smooth: 0.3, pitch: 0.1, handles: H });
export const tables = { s1, s2, s10a, s10b, s11 };
export const metrics = {
  s1: check(s1, 60, { roll: 81 }, "s1"), s2: check(s2, 60, {}, "s2"),
  s10a: check(s10a, 60, {}, "s10a"), s10b: check(s10b, 60, {}, "s10b"), s11: check(s11, 60, {}, "s11"),
};
const hide = `__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })`;
// Frame function for render.mjs: the table is baked into page source; t is seconds, tables are 60 fps.
export const tableFrame = (table, { hour = "17.6", f0 = 0 } = {}) => ({
  toString: () => `(() => { const T = ${JSON.stringify(table.map((c) => ({ pos: c.pos, target: c.target, roll: c.roll, fov: c.fov, near: 0.06 })))}; return (t) => { __film.hour(${typeof hour === "string" ? hour : `(${hour.toString()})(t)`}); ${hide}; __film.cam = T[Math.max(0, Math.min(T.length - 1, Math.round(t * 60) - ${f0}))]; }; })()`,
});
if (process.argv[1]?.endsWith("_stanford_steady.mjs")) console.log(JSON.stringify(metrics), JSON.stringify(lint(s1)));
