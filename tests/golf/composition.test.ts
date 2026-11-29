import { describe, expect, it } from "vitest";
import { COURSES } from "../../src/game/core/golf/courses";
import { heightAt, fairwayHalf, stationOf, teeBoxes, treesOf } from "../../src/game/core/golf/terrain";
import { framingTrees, postcard, sceneryCams, screenOf } from "../../src/game/scenes/golf/compose";

const holes = Object.values(COURSES).flatMap((c) => c.holes);
const gap = (p: { px: number; py: number; pz: number }, t: { x: number; y: number; z: number; cy: number; crx: number; cry: number }) =>
  Math.hypot(t.x - p.px, t.y + t.cy - p.py, t.z - p.pz) - Math.max(t.crx, t.cry);

describe("tee postcard (scenery only)", () => {
  for (const hole of holes)
    for (const portrait of [false, true])
      it(`${hole.id} ${portrait ? "portrait" : "landscape"}`, () => {
        const pc = postcard(hole, portrait);
        const p = pc.pose;
        for (const t of treesOf(hole)) expect(gap(p, t)).toBeGreaterThan(14);
        const g = hole.green;
        const s = screenOf(p, portrait, g.x, heightAt(hole, g.x, g.z), g.z);
        expect(s.d).toBeGreaterThan(0);
        expect(s.y).toBeGreaterThan(0.3);
        expect(s.y).toBeLessThan(0.48);
        expect(s.x > 0.35 && s.x < 0.65 && s.y > 0.74).toBe(false);
        expect(pc.groundShare).toBeGreaterThan(0.2);
        expect(pc.groundShare).toBeLessThan(0.56);
      });
  for (const hole of holes)
    it(`${hole.id} framing trees keep off the lenses and the line`, () => {
      const cams = sceneryCams(hole);
      const frame = framingTrees(hole, treesOf(hole));
      for (const t of frame) {
        for (const c of cams) expect(gap(c, t)).toBeGreaterThan(11.9);
        expect(gap(cams[0], t)).toBeGreaterThan(14);
        const st = stationOf(hole, t.x, t.z);
        expect(Math.abs(st.d)).toBeGreaterThan(fairwayHalf(hole, st.s, st.d >= 0 ? 1 : -1) + t.crx + 4);
      }
      if (hole.frame?.length) expect(frame.length).toBeGreaterThan(1);
      void teeBoxes;
    });
});
