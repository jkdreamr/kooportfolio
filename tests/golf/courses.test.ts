import { describe, expect, it } from "vitest";
import { COURSES } from "../../src/game/core/golf/courses";
import { fairwayHalf, heightAt, holeBounds, holeLength, stationOf, surfaceAt, TERRACE_RAMP, treesOf } from "../../src/game/core/golf/terrain";
import { surfaceFeel } from "../../src/game/core/golf/ground";
import type { Course, Hole } from "../../src/game/core/golf/types";

/** The hole validator (PLAN_GOLF §3.3). */
const slope = (hole: Hole, x: number, z: number) => {
  const e = 0.25;
  const gx = (heightAt(hole, x + e, z) - heightAt(hole, x - e, z)) / (2 * e);
  const gz = (heightAt(hole, x, z + e) - heightAt(hole, x, z - e)) / (2 * e);
  return Math.hypot(gx, gz);
};
const inFalseFront = (hole: Hole, x: number, z: number) => {
  const ff = hole.green.falseFront;
  if (!ff) return false;
  const n = hole.line.length;
  const [ax, az] = hole.line[n - 2],
    [bx, bz] = hole.line[n - 1];
  const l = Math.hypot(bx - ax, bz - az);
  const f = ((x - hole.green.x) * (bx - ax) + (z - hole.green.z) * (bz - az)) / l;
  return f < -hole.green.rz + ff.w + 2;
};
/** Inside a declared terrace or step transition (steep by design). */
const inTransition = (hole: Hole, x: number, z: number) => {
  const { s, d } = stationOf(hole, x, z);
  for (const sh of hole.shapes) {
    if (sh.k === "step" && Math.abs(s - sh.s) < sh.w / 2 + 2) return true;
    if (sh.k === "side" && s > sh.s0 - TERRACE_RAMP - 2 && s < sh.s1 + TERRACE_RAMP + 2) {
      if (Math.abs(Math.abs(d) - Math.abs(sh.d)) < sh.w / 2 + 2) return true;
      // The ramps at each end of the raised side.
      if ((s < sh.s0 + 2 || s > sh.s1 - 2) && Math.sign(d) === Math.sign(sh.d) && Math.abs(d) > Math.abs(sh.d) - sh.w) return true;
    }
  }
  return false;
};

function validate(course: Course, hole: Hole) {
  const problems: string[] = [];
  const t = course.tuning;
  const feel = surfaceFeel(t);
  if (surfaceAt(hole, hole.tee[0], hole.tee[1]) !== "tee") problems.push("tee is not on the tee");
  hole.pins.forEach((pin, i) => {
    if (surfaceAt(hole, pin[0], pin[1]) !== "green") problems.push(`pin ${i} off the green`);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (surfaceAt(hole, pin[0] + Math.cos(a) * 3.5, pin[1] + Math.sin(a) * 3.5) !== "green") {
        problems.push(`pin ${i} within 3.5 m of the fringe`);
        break;
      }
    }
    const limit = i === 0 ? 0.02 : 0.03;
    let worst = slope(hole, pin[0], pin[1]);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      worst = Math.max(worst, slope(hole, pin[0] + Math.cos(a), pin[1] + Math.sin(a)));
    }
    if (worst > limit) problems.push(`pin ${i} slope ${(worst * 100).toFixed(1)}% > ${limit * 100}%`);
  });
  const g = hole.green;
  let greenWorst = 0;
  for (let x = g.x - g.rx - 1; x <= g.x + g.rx + 1; x += 0.5)
    for (let z = g.z - g.rz - 1; z <= g.z + g.rz + 1; z += 0.5) {
      if (surfaceAt(hole, x, z) !== "green" || inFalseFront(hole, x, z)) continue;
      const sl = slope(hole, x, z);
      greenWorst = Math.max(greenWorst, sl);
      if (sl * 9.81 > feel.green.roll) {
        problems.push(`ball would not rest on the green at ${x.toFixed(1)},${z.toFixed(1)} (${(sl * 100).toFixed(1)}%)`);
        x = Infinity;
        break;
      }
    }
  if (greenWorst > 0.07) problems.push(`green slope ${(greenWorst * 100).toFixed(1)}% > 7%`);
  // Fairway: not steeper than 20%, balls rest, connected landing → fringe.
  const b = holeBounds(hole, 0);
  const cell = 2;
  const nx = Math.ceil((b.maxX - b.minX) / cell),
    nz = Math.ceil((b.maxZ - b.minZ) / cell);
  const fw = new Uint8Array(nx * nz);
  let steep = 0,
    rolls = 0;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = b.minX + i * cell,
        z = b.minZ + j * cell;
      const s = surfaceAt(hole, x, z);
      if (s === "fairway") {
        fw[i * nz + j] = 1;
        if (inTransition(hole, x, z)) continue;
        const sl = slope(hole, x, z);
        if (sl > 0.2) {
          steep++;
          if (process.env.GOLF_DEBUG) console.log(hole.id, 'steep', x.toFixed(0), z.toFixed(0), (sl * 100).toFixed(1));
        }
        if (sl * 9.81 > feel.fairway.roll) {
          rolls++;
          if (process.env.GOLF_DEBUG) console.log(hole.id, 'roll', x.toFixed(0), z.toFixed(0), (sl * 100).toFixed(1));
        }
      } else if (s === "fringe" || s === "green") fw[i * nz + j] = 2;
    }
  if (steep) problems.push(`${steep} fairway cells steeper than 20%`);
  if (rolls) problems.push(`${rolls} fairway cells where a ball cannot rest`);
  if (hole.par > 3) {
    // Seed: the first fairway cell past 150 m along the line.
    let seed = -1;
    for (let s = 150; s < holeLength(hole) && seed < 0; s += 2) {
      for (let i = 0; i < nx && seed < 0; i++)
        for (let j = 0; j < nz; j++) {
          if (fw[i * nz + j] !== 1) continue;
          const st = stationOf(hole, b.minX + i * cell, b.minZ + j * cell);
          if (Math.abs(st.s - s) < 1.5 && Math.abs(st.d) < 6) {
            seed = i * nz + j;
            break;
          }
        }
    }
    if (seed < 0) problems.push("no fairway in the landing zone");
    else {
      const seen = new Uint8Array(nx * nz);
      const stack = [seed];
      seen[seed] = 1;
      let reached = false;
      while (stack.length) {
        const c = stack.pop()!;
        const i = Math.floor(c / nz),
          j = c % nz;
        for (let di = -1; di <= 1; di++)
          for (let dj = -1; dj <= 1; dj++) {
            const a = i + di,
              bb = j + dj;
            if (a < 0 || bb < 0 || a >= nx || bb >= nz) continue;
            const k = a * nz + bb;
            if (seen[k]) continue;
            if (fw[k] === 2) reached = true;
            if (fw[k] !== 1) continue;
            seen[k] = 1;
            stack.push(k);
          }
      }
      if (!reached) problems.push("fairway does not connect the landing zone to the fringe");
    }
  }
  const inside = (x: number, z: number) => Math.abs(stationOf(hole, x, z).d) <= hole.bounds;
  for (const bk of hole.bunkers) if (!inside(bk.x, bk.z)) problems.push("bunker outside bounds");
  for (const r of hole.rocks) if (!inside(r.x, r.z)) problems.push("rock outside bounds");
  for (const w of hole.water) {
    const cx = w.pts.reduce((s, p) => s + p[0], 0) / w.pts.length,
      cz = w.pts.reduce((s, p) => s + p[1], 0) / w.pts.length;
    if (!inside(cx, cz)) problems.push("water outside bounds");
  }
  for (const tr of treesOf(hole)) {
    const st = stationOf(hole, tr.x, tr.z);
    const hw = fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1);
    if (hw > 0 && Math.abs(st.d) < hw) problems.push(`tree on the fairway at ${tr.x.toFixed(0)},${tr.z.toFixed(0)}`);
  }
  if (hole.obTee) {
    if (surfaceAt(hole, hole.obTee[0], hole.obTee[1]) !== "tee") problems.push("OB tee is not a tee box");
    const st = stationOf(hole, hole.obTee[0], hole.obTee[1]);
    if (Math.abs(st.d) > fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1) + 2) problems.push("OB tee is not on the fairway line");
  }
  return problems;
}

describe("golf courses: the hole validator", () => {
  for (const course of Object.values(COURSES))
    for (const hole of course.holes)
      it(`${course.name} ${hole.id} ${hole.name}`, () => {
        expect(validate(course, hole)).toEqual([]);
      });

  it("lengths match the card (±5 in the course's units)", () => {
    for (const course of Object.values(COURSES))
      for (const hole of course.holes) {
        const metres = holeLength(hole);
        const shown = course.tuning.units === "yd" ? metres / 0.9144 : metres;
        expect(Math.abs(shown - hole.length), `${hole.name}: ${shown.toFixed(0)} vs ${hole.length}`).toBeLessThanOrEqual(5);
      }
  });
});

export { validate };
