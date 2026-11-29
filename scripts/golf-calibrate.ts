/**
 * Calibrates the bag (PLAN_GOLF §4.1): bisects each club's launch speed per
 * shot type until `simulate` on flat fairway, flush, no wind, carries the
 * table distance, then fits carry ∝ speed^α. Prints the SPEEDS table for
 * core/golf/clubs.ts. Run:
 *   npx esbuild scripts/golf-calibrate.ts --bundle --platform=node --outfile=/tmp/golf-cal.cjs && node /tmp/golf-cal.cjs
 */
import { CLUBS, SHOT_TYPES } from "../src/game/core/golf/clubs";
import { simulate } from "../src/game/core/golf/simulate";
import { flatField } from "../src/game/core/golf/terrain";
import { FOOTHILLS, TERRACES } from "../src/game/core/golf/courses/tuning";

const field = flatField(FOOTHILLS);
const kfield = flatField(TERRACES);
const deg = Math.PI / 180;
const shot = (f: typeof field, speed: number, launch: number, spin: number) =>
  simulate(f, 0, 0, { speed, angle: launch * deg, dir: 0, spin, tilt: 0 });
const lines: string[] = [];
for (const club of CLUBS) {
  if (club.id === "P") continue;
  const parts: string[] = [];
  for (const type of club.types) {
    const tp = SHOT_TYPES[type];
    const target = club.carry * tp.carry;
    const launch = club.launch * tp.launch,
      spin = club.spin * tp.spin;
    let lo = 3,
      hi = 95;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (shot(field, mid, launch, spin).carry < target) lo = mid;
      else hi = mid;
    }
    const v = (lo + hi) / 2;
    const r = shot(field, v, launch, spin);
    const half = shot(field, v * 0.6, launch, spin).carry;
    const alpha = Math.log(half / r.carry) / Math.log(0.6);
    const k = shot(kfield, v, launch, spin);
    parts.push(`${type}: [${v.toFixed(2)}, ${alpha.toFixed(3)}]`);
    console.log(
      `${club.id.padEnd(3)} ${type.padEnd(5)} v=${v.toFixed(2)} carry=${r.carry.toFixed(1)}/${target.toFixed(1)} apex=${r.apex.toFixed(1)} land=${(r.landAngle / deg).toFixed(1)}° α=${alpha.toFixed(2)} rollS=${(r.total - r.carry).toFixed(1)} rollK=${(k.total - k.carry).toFixed(1)} hang=${r.hang.toFixed(2)}`,
    );
  }
  lines.push(`  ${club.id.length > 2 || /^\d/.test(club.id) ? `"${club.id}"` : club.id}: { ${parts.join(", ")} },`);
}
console.log("\nexport const SPEEDS = {\n" + lines.join("\n") + "\n};");
