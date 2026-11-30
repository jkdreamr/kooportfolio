import { describe, expect, it } from "vitest";
import { COURSES } from "../../src/game/core/golf/courses";
import { launchFor } from "../../src/game/core/golf/shot";
import { simulate } from "../../src/game/core/golf/simulate";
import { CLUBS } from "../../src/game/core/golf/clubs";
import { holeBounds, holeField, surfaceAt } from "../../src/game/core/golf/terrain";
import type { ShotType } from "../../src/game/core/golf/types";

/** Every shot, from anywhere on every hole, ends at rest (or in the cup or
 * a hazard) at a real place within a bounded time: no frozen balls. */
const SHOTS = Number(process.env.GOLF_STRESS ?? 300);
const TYPES: ShotType[] = ["full", "punch", "chip", "flop"];
describe("golf: every shot terminates at a valid lie", () => {
  for (const course of Object.values(COURSES))
    for (const hole of course.holes)
      it(`${hole.id}: ${SHOTS} random shots`, () => {
        const field = holeField(course, hole, hole.pins[1]);
        const b = holeBounds(hole, 0);
        let k = hole.base.seed * 7919 + 13;
        const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
        let worst = 0;
        for (let i = 0; i < SHOTS; i++) {
          const x = b.minX + rnd() * (b.maxX - b.minX),
            z = b.minZ + rnd() * (b.maxZ - b.minZ);
          const surface = surfaceAt(hole, x, z);
          if (surface === "water" || surface === "cup") continue;
          const club = CLUBS[Math.floor(rnd() * CLUBS.length)];
          const type = club.id === "P" ? "full" : TYPES[Math.floor(rnd() * 4)];
          const l = launchFor(
            { club: club.id, type, shape: (rnd() - 0.5) * 2, aim: rnd() * Math.PI * 2, power: 0.2 + rnd() * 0.9, contact: (rnd() - 0.5) * 0.6 },
            { tuning: course.tuning, lie: { surface, up: 0, side: 0 }, greenside: false, scatter: 0, puttScale: 12 },
          );
          const r = simulate(field, x, z, l, (rnd() - 0.5) * 12, (rnd() - 0.5) * 12);
          worst = Math.max(worst, r.duration);
          expect(Number.isFinite(r.rest.x) && Number.isFinite(r.rest.z) && Number.isFinite(r.rest.y), `${hole.id} #${i}`).toBe(true);
          const at = `${hole.id} #${i} from ${x.toFixed(1)},${z.toFixed(1)} ${club.id}`;
          // Air time is physics (a few seconds); bounces then a roll watchdogged at 12 s.
          expect(r.duration, at).toBeLessThan(22);
          expect(r.duration - r.hang, at).toBeLessThan(16);
          if (r.outcome === "rest") expect(surfaceAt(hole, r.rest.x, r.rest.z)).not.toBe("water");
        }
        expect(worst).toBeGreaterThan(0);
      }, 120000);
});
