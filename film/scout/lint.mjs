// Steady-camera lint for every home shot (film/harness/steady.mjs limits: yaw <= 40 deg/s, 0 reversals, 0 roll).
import { lint } from "../harness/steady.mjs";
import { TAB as T12, H1 } from "../shots/_take.mjs";
import { TAB as T4 } from "../shots/h4.mjs";
const tabOf = (shot) => JSON.parse(/const TAB = (\[.*?\]);/s.exec(shot.frame.toString())[1]);
const out = { "h1+h2 path": lint(T12), h4: lint(T4) };
const ride = (await import("../shots/_ride.mjs")).LINT; ride.h5.forEach((l, i) => (out["h5 mount " + (i + 1)] = l)); ride.h6.forEach((l, i) => (out["h6 mount " + (i + 1)] = l));

// h3 and x3 hold a fixed heading by construction (camera = subject or line position + constant offset, constant target offset).
out.h3 = lint(Array.from({ length: 234 }, (_, f) => ({ pos: [-9.8 - 1.2 * f / 60, 1.75, -20.15], target: [-17.8 - 1.2 * f / 60, 0.95, -20.15] })));
out.x3 = lint(Array.from({ length: 67 }, (_, f) => { const x = -33 + 19 * f / 60; return { pos: [x, 1.7, -16.3], target: [x + 8.829, 1.9, -16.3 - 4.695] }; }));
for (const k of Object.keys(out).sort()) console.log(k, JSON.stringify(out[k]));
