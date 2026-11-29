import { describe, expect, it } from "vitest";
import { RushRuntime } from "../../src/game/scenes/bannerRush/runtime";
import { controllers } from "../../src/game/core/bannerRush/controller";
import { CARD_IDS, STARTER_DECKS, type CardId } from "../../src/game/core/bannerRush/cards";
import { PH_OVER } from "../../src/game/core/bannerRush/constants";
import { Recorder, runReplay } from "../../src/game/core/bannerRush/replay";
import type { DeployInput, MatchConfig } from "../../src/game/core/bannerRush/types";
import { fitCamera, screenToTile, setPose, tileToScreen } from "../../src/game/scenes/bannerRush/camera";

const LAWN = [...STARTER_DECKS.lawnRush.cards] as CardId[];
const config = (seed: number, decks: [CardId[], CardId[]] = [LAWN, LAWN]): MatchConfig => ({ seed, decks, ai: controllers({ kind: "inputs" }, { kind: "inputs" }), modifiers: [] });
/** A runtime that steps one tick per call. */
function live(seed: number) {
  const rt = new RushRuntime(config(seed));
  rt.held = false;
  rt.state.glow[0] = rt.state.glow[1] = 1680; // 10 Glow each
  return rt;
}
const tick = (rt: RushRuntime) => rt.advance(0.05);
/** The first troop card in a side's hand. */
function troopSlot(rt: RushRuntime, side: 0 | 1) {
  for (let k = 0; k < 4; k++) {
    const id = CARD_IDS[rt.state.cards[side * 8 + k]];
    if (!["smash", "gostone", "comet", "telescope", "haycart"].includes(id)) return k;
  }
  return 0;
}
const units = (rt: RushRuntime) => {
  const out: { i: number; side: number; y: number }[] = [];
  for (let i = 6; i < 72; i++) if (rt.state.alive[i]) out.push({ i, side: rt.state.side[i], y: rt.state.y[i] });
  return out;
};

describe("Banner Rush local versus", () => {
  it("both sides' inputs in one tick are both accepted, each on its own half", () => {
    const rt = live(3);
    expect(rt.deploy(troopSlot(rt, 0), 8.5, 20.5, 0)).toBe(0);
    expect(rt.deploy(troopSlot(rt, 1), 8.5, 7.5, 1)).toBe(0);
    tick(rt);
    for (let k = 0; k < 30; k++) tick(rt);
    const u = units(rt);
    expect(u.some((e) => e.side === 0 && e.y > 14)).toBe(true);
    expect(u.some((e) => e.side === 1 && e.y < 14)).toBe(true);
  });

  it("refuses Player 2's troop on Player 1's half (and the other way round)", () => {
    const rt = live(4);
    expect(rt.deploy(troopSlot(rt, 1), 8.5, 20.5, 1)).not.toBe(0);
    expect(rt.deploy(troopSlot(rt, 0), 8.5, 6.5, 0)).not.toBe(0);
    expect(rt.check(troopSlot(rt, 1), 8.5, 6.5, 1)).toBe(0);
  });

  it("one queued input per side; a second one the same tick waits", () => {
    const rt = live(5);
    expect(rt.deploy(troopSlot(rt, 1), 8.5, 7.5, 1)).toBe(0);
    expect(rt.deploy(troopSlot(rt, 1), 4.5, 7.5, 1)).toBe(7);
    expect(rt.deploy(troopSlot(rt, 0), 8.5, 20.5, 0)).toBe(0);
  });

  it("alternates which side goes first inside a tick", () => {
    const first: number[] = [];
    for (const extra of [0, 1]) {
      const rt = live(6);
      for (let k = 0; k < extra; k++) tick(rt);
      const parity = rt.state.tick & 1;
      rt.deploy(troopSlot(rt, 0), 8.5, 20.5, 0);
      rt.deploy(troopSlot(rt, 1), 8.5, 7.5, 1);
      tick(rt);
      for (let k = 0; k < 30; k++) tick(rt);
      const u = units(rt);
      // The input that went first takes the lower entity slot.
      const low = u.reduce((a, b) => (b.i < a.i ? b : a));
      first.push(low.side ^ parity);
    }
    expect(first[0]).toBe(first[1]);
  });

  it("is fair: the same bot through both input paths, same deck, wins 40-60% over 100 seeds", () => {
    let p1 = 0,
      p2 = 0;
    // (printed for the report)
    for (let seed = 1; seed <= 100; seed++) {
      const rt = new RushRuntime(config(seed * 7919));
      rt.held = false;
      rt.autoBot = "mirror";
      rt.autoBot2 = "mirror";
      rt.maxTicksPerFrame = 400;
      rt.speed = 200;
      for (let k = 0; k < 40 && rt.state.phase !== PH_OVER; k++) rt.advance(0.1);
      if (rt.state.winner === 0) p1++;
      else if (rt.state.winner === 1) p2++;
    }
    const decided = p1 + p2;
    console.log(`local fairness: P1 ${p1}, P2 ${p2}, draws ${100 - decided}`);
    expect(decided).toBeGreaterThan(50);
    expect(p1 / decided).toBeGreaterThanOrEqual(0.4);
    expect(p1 / decided).toBeLessThanOrEqual(0.6);
  }, 120000);

  it("a recorded two-human match replays to the same end state", () => {
    const cfg = config(42);
    const rt = new RushRuntime(cfg);
    rt.held = false;
    const rec = new Recorder(cfg);
    // Record what both humans queued, in the order the runtime sends it.
    const sent: DeployInput[] = [];
    rt.sinks.push(() => {});
    rt.autoBot = "mirror";
    rt.autoBot2 = "pusher";
    const original = rt.deploy.bind(rt);
    rt.deploy = (slot, x, y, side = 0) => {
      const r = original(slot, x, y, side);
      if (r === 0) sent.push({ side, slot, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
      return r;
    };
    let guard = 0;
    while (rt.state.phase !== PH_OVER && guard++ < 6000) {
      const t = rt.state.tick;
      sent.length = 0;
      rt.advance(0.05);
      // advance ran one tick: the queued inputs were stepped at tick t, side (t & 1) first.
      const first = t & 1;
      for (const side of [first, 1 - first]) for (const inp of sent) if (inp.side === side) rec.record(t, inp);
    }
    expect(rt.state.phase).toBe(PH_OVER);
    const again = runReplay(rec.replay());
    expect([again.winner, again.banners[0], again.banners[1], again.endTick]).toEqual([rt.state.winner, rt.state.banners[0], rt.state.banners[1], rt.state.endTick]);
  });
});

describe("Banner Rush side camera (local versus)", () => {
  const SAFE = { top: 64, bottom: 178, left: 24, right: 24 };
  const probes: [number, number, number][] = [
    [-8.4, 0, -14.6],
    [8.4, 0, -14.6],
    [-8.4, 0, 14.6],
    [8.4, 0, 14.6],
    [-6.5, 3.6, -6.5],
    [6.5, 3.6, -6.5],
    [-6.5, 3.6, 6.5],
    [6.5, 3.6, 6.5],
    [0, 5.4, -11],
    [0, 5.4, 11],
  ];
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [1024, 640],
  ])
    it(`${w}×${h}: every probe inside the safe rectangle, round trip, P1 on the left`, () => {
      const fit = fitCamera(w, h, SAFE, { side: true, pitch: 60 });
      setPose(fit, w, h);
      for (const [x, y, z] of probes) {
        const p = tileToScreen(x + 8, z + 14, y);
        expect(p.x).toBeGreaterThanOrEqual(SAFE.left - 0.5);
        expect(p.x).toBeLessThanOrEqual(w - SAFE.right + 0.5);
        expect(p.y).toBeGreaterThanOrEqual(SAFE.top - 0.5);
        expect(p.y).toBeLessThanOrEqual(h - SAFE.bottom + 0.5);
      }
      for (const [x, y] of [
        [2.5, 3.5],
        [12, 20],
        [8, 14],
      ]) {
        const s = tileToScreen(x, y);
        const t = screenToTile(s.x, s.y);
        expect(t.x).toBeCloseTo(x, 2);
        expect(t.y).toBeCloseTo(y, 2);
      }
      // Side 0's half (y 15-28) is on the left of the screen; the upper bridge (x 3) is above the lower (x 13).
      expect(tileToScreen(8, 22).x).toBeLessThan(tileToScreen(8, 6).x);
      expect(tileToScreen(3, 14).y).toBeLessThan(tileToScreen(13, 14).y);
    });
});
