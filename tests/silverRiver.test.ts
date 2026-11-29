import { describe, expect, it } from "vitest";
import {
  CRUISE_BEATS,
  CRUISE_DRIFT,
  CRUISE_LEAVE,
  CRUISE_LENGTH,
  CRUISE_SECONDS,
  FERRY_CYCLE,
  FERRY_LANE_Z,
  FERRY_PIER_X,
  FERRY_WIDTH,
  MOUTH,
  RIBBON_HALF,
  RIBBON_SPAN,
  RIVER_Y,
  beatAt,
  canBoard,
  coastX,
  cruiseAt,
  cruiseHour,
  cruisePoint,
  ferryAt,
  type CruiseState,
  type FerryState,
} from "../src/game/core/hanRiver";
import { ARCH_AT, DECK_Y, LANTERN_SPAN, routeGap, silverRiverSet } from "../src/game/core/silverRiver";
import { KOREA_COAST } from "../src/game/core/koreaDistrict";
import { STAMP_IDS, stampMemory } from "../src/game/core/passport";
import { addMemory, isMemoryId } from "../src/shared/save";
import { undersideFalls, undersideModel, undersideSpec } from "../src/game/core/islandUnderside";
import { projectRight, projectUp } from "../src/game/core/islandView";
import { KOREA_BRIDGE, KOREA_BRIDGE_PIERS } from "../src/game/world/HanRiverBridge";
import { KOREA_PAVING_FOOTPRINTS } from "../src/game/world/KoreaWorldEnvironment";
import { ROAD_NETWORKS } from "../src/game/world/env/roads";
import { activeNpcCrowd } from "../src/game/core/npcState";
import { canWalk, findPath } from "../src/game/core/world";

const ferry = (): FerryState => ({ x: 0, z: 0, heading: 0, boardingLeft: 0, backIn: 0 });
const out = (): CruiseState => ({ ...ferry(), s: 0 });
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** The ferry's mast top above its waterline root (world/korea/HanRiverLife.tsx). */
const MAST = 1.8;

describe("Silver River cruise", () => {
  it("has a stamp the save will accept", () => {
    expect(STAMP_IDS).toContain("korea.silver-river");
    // Memory flags are lowercase: a stamp with any other id could never be kept.
    for (const id of STAMP_IDS) expect(isMemoryId(stampMemory(id)), id).toBe(true);
    expect(addMemory({ memories: [] }, stampMemory("korea.silver-river")).memories).toHaveLength(1);
  });
  it("leaves and rejoins the ferry's timetable without a jump", () => {
    const a = cruiseAt(0, out()),
      from = ferryAt(CRUISE_LEAVE, ferry());
    expect(Math.hypot(a.x - from.x, a.z - from.z)).toBeLessThan(0.01);
    expect(turn(a.heading, from.heading)).toBeLessThan(0.01);
    const b = cruiseAt(CRUISE_SECONDS, out()),
      to = ferryAt(CRUISE_LEAVE + CRUISE_SECONDS, ferry());
    expect((CRUISE_LEAVE + CRUISE_SECONDS) % FERRY_CYCLE).toBe(36);
    expect(Math.hypot(b.x - to.x, b.z - to.z)).toBeLessThan(0.01);
    expect(turn(b.heading, to.heading)).toBeLessThan(0.01);
    expect(b.backIn).toBeCloseTo(to.backIn, 5);
  });
  it("sails smoothly: no jumps, gentle turns, under 5 m/s", () => {
    const a = out(),
      b = out();
    for (let u = 0; u < CRUISE_SECONDS; u += 0.1) {
      cruiseAt(u, a);
      cruiseAt(u + 0.1, b);
      expect(Math.hypot(b.x - a.x, b.z - a.z) / 0.1, `u=${u}`).toBeLessThan(5);
      expect(turn(b.heading, a.heading), `u=${u}`).toBeLessThan(0.05);
    }
    const p = { x: 0, z: 0, heading: 0 },
      q = { x: 0, z: 0, heading: 0 };
    for (let i = 1; i < 1000; i++) {
      cruisePoint(i / 1000 - 0.002, p);
      cruisePoint(i / 1000 + 0.002, q);
      const radius = (0.004 * CRUISE_LENGTH) / Math.max(1e-9, turn(q.heading, p.heading));
      expect(radius, `s=${i / 1000}`).toBeGreaterThan(12);
    }
  });
  it("runs dead straight through the channel, the bridge and the gate", () => {
    const p = { x: 0, z: 0, heading: 0 };
    for (let i = 0; i <= 2000; i++) {
      cruisePoint(i / 2000, p);
      if (p.x > coastX(FERRY_LANE_Z) + 1) continue;
      // The hull stays inside the 6 m channel with over a metre each side.
      expect(Math.abs(p.z - FERRY_LANE_Z), `x=${p.x}`).toBeLessThan(0.2);
      expect(p.z - FERRY_WIDTH / 2 - MOUTH.z0).toBeGreaterThan(1.2);
      expect(MOUTH.z1 - p.z - FERRY_WIDTH / 2).toBeGreaterThan(1.2);
    }
  });
  it("leaves the island behind once it is past the lip", () => {
    const p = { x: 0, z: 0, heading: 0 };
    const gap = (x: number, z: number) => {
      let best = Infinity;
      KOREA_COAST.forEach(([ax, az], i) => {
        const [bx, bz] = KOREA_COAST[(i + 1) % KOREA_COAST.length];
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
      });
      return best;
    };
    let far = 0;
    for (let i = 0; i <= 500; i++) {
      cruisePoint(i / 500, p);
      if (p.x > 86) expect(gap(p.x, p.z), `s=${i / 500}`).toBeGreaterThan(8);
      far = Math.max(far, p.x);
    }
    expect(far).toBeGreaterThan(170);
  });
  it("has beats covering the whole route, in order", () => {
    expect(CRUISE_BEATS[0][1]).toBe(0);
    expect(CRUISE_BEATS[CRUISE_BEATS.length - 1][2]).toBe(1);
    for (let i = 1; i < CRUISE_BEATS.length; i++) expect(CRUISE_BEATS[i][1]).toBe(CRUISE_BEATS[i - 1][2]);
    expect(beatAt(0)).toBe(0);
    expect(beatAt(0.6)).toBe(3);
    expect(beatAt(1)).toBe(CRUISE_BEATS.length - 1);
  });
  it("brings dusk down past the gate, the short way round the clock", () => {
    expect(cruiseHour(0, 15)).toBeCloseTo(15, 5);
    expect(cruiseHour(0.2, 15)).toBeCloseTo(21, 5);
    expect(cruiseHour(1, 15)).toBeCloseTo(21, 5);
    expect(cruiseHour(0.2, 2)).toBeCloseTo(21, 5);
    // 02:00 goes back through midnight, not forward through noon.
    const mid = cruiseHour(0.065, 2);
    expect(mid > 21 || mid < 2).toBe(true);
  });
});

describe("the Han bridge", () => {
  it("crosses bank to bank, and the ferry keeps east of it", () => {
    const { x, half, z0, z1 } = KOREA_BRIDGE;
    expect(z0).toBeLessThan(22);
    expect(z1).toBeGreaterThan(44);
    const path = findPath([x, 19], [x, 47], "korea");
    expect(path.length).toBeGreaterThan(0);
    const s = ferry();
    for (let t = 0; t < FERRY_CYCLE; t += 0.25) {
      ferryAt(t, s);
      // Bow to pivot is 3.5: it can turn without touching the deck.
      expect(s.x - 3.5, `t=${t}`).toBeGreaterThan(x + half + 0.3);
    }
    // Home early: it waits at the pier, boarding, before it sails again.
    expect(canBoard(ferryAt(80, ferry()))).toBe(true);
    expect(ferryAt(80, ferry()).x).toBe(FERRY_PIER_X);
    expect(ferryAt(50, ferry()).backIn).toBeCloseTo(26, 5);
  });
});

describe("no floating roads around the Han", () => {
  /** Open water: the basin, and the mouth out to the coast. */
  const wet = (x: number, z: number) =>
    (x > -12 && x < 62 && z > 22 && z < 44) || (x >= 62 && z > MOUTH.z0 && z < MOUTH.z1 && x < coastX(z) + 1);
  const inCoast = (x: number, z: number) => {
    let inside = false;
    for (let i = 0, j = KOREA_COAST.length - 1; i < KOREA_COAST.length; j = i++) {
      const [ax, az] = KOREA_COAST[j],
        [bx, bz] = KOREA_COAST[i];
      if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
    }
    return inside;
  };
  it("every road and paving piece lies on the ground, none over water or air", () => {
    const pieces: [string, readonly number[]][] = [
      ...ROAD_NETWORKS.korea.flatMap((net) => net.rects.map((r, i): [string, readonly number[]] => [`${net.style} road ${i}`, r])),
      ...KOREA_PAVING_FOOTPRINTS.map((r, i): [string, readonly number[]] => [`paving ${i}`, r]),
    ];
    expect(pieces.length).toBeGreaterThan(30);
    for (const [name, [cx, cz, w, d]] of pieces)
      for (let x = cx - w / 2 + 0.05; x < cx + w / 2; x += 0.5)
        for (let z = cz - d / 2 + 0.05; z < cz + d / 2; z += 0.5) {
          expect(wet(x, z), `${name} over water at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
          expect(inCoast(x, z), `${name} off the island at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(true);
        }
  });
  it("the only decks over water are bridges across it, bank to bank on supports", () => {
    // The Han bridge: across the river (not along it), a pier under every
    // span, water either side.
    const { x, half, z0, z1 } = KOREA_BRIDGE;
    expect(z0).toBeLessThan(22);
    expect(z1).toBeGreaterThan(44);
    expect(half * 2).toBeLessThan((z1 - z0) / 3);
    const supports = [22, ...KOREA_BRIDGE_PIERS, 44];
    for (let i = 1; i < supports.length; i++) {
      expect(supports[i] - supports[i - 1]).toBeGreaterThan(3);
      expect(supports[i] - supports[i - 1]).toBeLessThan(8);
    }
    for (const z of KOREA_BRIDGE_PIERS) expect(wet(x, z)).toBe(true);
    for (const side of [-1, 1]) for (let z = 23; z < 44; z += 1) expect(canWalk(x + side * (half + 1), z, "korea")).toBe(false);
    // The lifting bridge at the mouth: one short span, hinged on both banks.
    const [bx0, bx1] = MOUTH.bridge;
    expect(MOUTH.z1 - MOUTH.z0).toBeLessThan(6.5);
    expect(bx1 - bx0).toBeLessThan(4);
    expect(canWalk((bx0 + bx1) / 2, MOUTH.z0 - 0.6, "korea")).toBe(true);
    expect(canWalk((bx0 + bx1) / 2, MOUTH.z1 + 0.6, "korea")).toBe(true);
  });
});

describe("where the Han leaves the island", () => {
  const model = undersideModel("korea"),
    view = undersideSpec("korea").view,
    falls = undersideFalls("korea");
  /** A world point in the village view's screen plane (world units at zoom 1). */
  const screen = (x: number, y: number, z: number): [number, number] => [
    projectRight(x - view[0], y - 0.7, z - view[1]),
    projectUp(x - view[0], y - 0.7, z - view[1]),
  ];
  /** The mouth's fall, and the ribbon's two legs near the island. */
  const fall: [number, number, number][] = [];
  for (let i = 0; i < falls.positions.length; i += 3)
    if (falls.positions[i] > 70) fall.push([falls.positions[i], falls.positions[i + 1], falls.positions[i + 2]]);
  const ribbon: [number, number, number][] = [];
  const p = { x: 0, z: 0, heading: 0 };
  for (let s = RIBBON_SPAN[0]; s <= RIBBON_SPAN[1]; s += 0.002) {
    cruisePoint(s, p);
    ribbon.push([p.x, RIVER_Y, p.z]);
  }
  it("pours off the lip as a fall the width of the channel", () => {
    const mouth = falls.springs[0];
    expect(Math.abs(mouth.point[2] - (MOUTH.z0 + MOUTH.z1) / 2)).toBeLessThan(0.3);
    expect(Math.abs(mouth.width - (MOUTH.z1 - MOUTH.z0))).toBeLessThan(0.6);
    expect(Math.abs(mouth.point[1] - RIVER_Y)).toBeLessThan(0.2);
    expect(Math.abs(mouth.point[0] - coastX(FERRY_LANE_Z))).toBeLessThan(1.5);
    // A long drop into the cloud below, and nothing of the ribbon left hanging.
    expect(Math.min(...fall.map((q) => q[1]))).toBeLessThan(RIVER_Y - 30);
  });
  it("keeps every floating islet clear of the fall, the ribbon and each other", () => {
    expect(model.islets.length).toBeGreaterThanOrEqual(4);
    for (const [n, islet] of model.islets.entries()) {
      const [x, y, z] = islet.top,
        label = `islet ${n}`;
      // In the world: never in the falling water, never under the ribbon's spray.
      for (const [fx, fy, fz] of fall)
        if (fy < y + 4 && fy > y - islet.depth - 2) expect(Math.hypot(fx - x, fz - z), label).toBeGreaterThan(islet.radius + 4);
      for (const [rx, , rz] of ribbon) expect(Math.hypot(rx - x, rz - z, RIVER_Y - y), label).toBeGreaterThan(islet.radius + RIBBON_HALF + 3);
      // From the village's camera: its silhouette (cap, waist, tip) never
      // crosses the fall or the ribbon, so nothing reads as stacked.
      const cap = screen(x, y, z),
        tip = screen(x, y - islet.depth, z),
        waist: [number, number] = [(cap[0] + tip[0]) / 2, (cap[1] + tip[1]) / 2];
      for (const q of [...fall, ...ribbon]) {
        const [sx, sy] = screen(...q);
        expect(Math.hypot(sx - cap[0], sy - cap[1]), label).toBeGreaterThan(islet.radius + 4);
        expect(Math.hypot(sx - waist[0], sy - waist[1]), label).toBeGreaterThan(islet.radius * 0.7 + 4);
        expect(Math.hypot(sx - tip[0], sy - tip[1]), label).toBeGreaterThan(4);
      }
      for (const [k, other] of model.islets.entries()) {
        if (k === n) continue;
        const o = screen(...other.top);
        expect(Math.hypot(o[0] - cap[0], o[1] - cap[1]), label).toBeGreaterThan(islet.radius + other.radius + 4);
        expect(Math.hypot(other.top[0] - x, other.top[2] - z), label).toBeGreaterThan(islet.radius + other.radius + 3);
      }
    }
  });
});

describe("the Han's mouth", () => {
  it("keeps the east bank's walk across the channel on the lifting bridge", () => {
    const [x0, x1] = MOUTH.bridge,
      mid = (x0 + x1) / 2;
    for (let z = MOUTH.z0 - 2; z <= MOUTH.z1 + 2; z += 0.25) expect(canWalk(mid, z, "korea"), `z=${z}`).toBe(true);
    // The channel either side of the bridge is water.
    for (let x = 62.5; x < x0; x += 0.5) expect(canWalk(x, 41, "korea"), `x=${x}`).toBe(false);
    // Nobody steps off the deck's edges into the water.
    for (let z = MOUTH.z0 + 0.4; z < MOUTH.z1 - 0.3; z += 0.4) {
      expect(canWalk(x0 + 0.2, z, "korea")).toBe(false);
      expect(canWalk(x1 - 0.2, z, "korea")).toBe(false);
    }
    const path = findPath([mid, 35.5], [mid, 46.5], "korea");
    let length = 0;
    for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    expect(path.length).toBeGreaterThan(0);
    expect(length).toBeLessThan(16);
  });
  it("leaves every Korea villager's route on walkable ground, off the lifting bridge", () => {
    const crowd = activeNpcCrowd("korea");
    expect(crowd.length).toBeGreaterThan(5);
    for (const { npc } of crowd)
      for (const [x, z] of npc.route ?? []) {
        expect(canWalk(x, z, "korea"), `${npc.id} ${x},${z}`).toBe(true);
        // A villager on a lifted leaf would stand in the air.
        expect(x > 66 && z > MOUTH.z0 - 2 && z < MOUTH.z1 + 2, `${npc.id} ${x},${z}`).toBe(false);
      }
  });
});

describe("Silver River set", () => {
  it("is the same every time, and smaller on lower tiers", () => {
    const high = silverRiverSet("high");
    expect(JSON.stringify(silverRiverSet("high"))).toBe(JSON.stringify(high));
    const medium = silverRiverSet("medium"),
      low = silverRiverSet("low");
    expect(medium.panes.length).toBeLessThan(high.panes.length * 0.6);
    expect(medium.magpies.length).toBeLessThan(high.magpies.length * 0.6);
    expect(medium.lotus.length).toBeLessThan(high.lotus.length * 0.6);
    expect(low.bursts).toHaveLength(2);
    expect(high.bursts).toHaveLength(5);
  });
  it("stays inside its instance budgets", () => {
    const set = silverRiverSet("high");
    const boxes = set.blocks.length + set.beams.length + set.lotus.length + 24 + set.magpies.length * 2;
    const glows = set.glows.length + set.spans.length * 6 + 40 + set.lotus.length + set.sky.length + 24 + 2 + set.bursts.length * 49;
    expect(boxes).toBeLessThanOrEqual(1600);
    expect(set.columns.length).toBeLessThanOrEqual(320);
    expect(glows).toBeLessThanOrEqual(900);
    expect(set.blocks.length).toBeGreaterThan(280);
  });
  it("keeps the ribbon clear: towers off the water, decks and the arch over the mast", () => {
    const set = silverRiverSet("high");
    for (const b of set.blocks) {
      if (b.p[1] > DECK_Y) continue; // bridge decks cross on purpose
      const reach = Math.max(b.s[0], b.s[2]) / 2;
      if (b.s[1] > DECK_Y - RIVER_Y - 1 && b.s[0] < 1.2) continue; // bridge piers, checked below
      expect(routeGap(b.p[0], b.p[2]) - reach, JSON.stringify(b)).toBeGreaterThan(RIBBON_HALF);
    }
    // Bridge piers stand outside the water the rider can steer over.
    for (const span of set.spans) {
      const piers = set.blocks.filter((b) => b.s[0] === 1.1 && Math.hypot(b.p[0] - span.x, b.p[2] - span.z) < 9);
      expect(piers).toHaveLength(2);
      for (const pier of piers) {
        // Clear of the widest the rider can steer, and standing in the ribbon.
        expect(routeGap(pier.p[0], pier.p[2]) - 0.55).toBeGreaterThan(CRUISE_DRIFT + FERRY_WIDTH / 2 + 0.3);
        expect(routeGap(pier.p[0], pier.p[2])).toBeLessThan(RIBBON_HALF);
        expect(pier.p[1] - pier.s[1] / 2).toBeLessThan(RIVER_Y);
      }
    }
    expect(DECK_Y).toBeGreaterThan(MAST + 0.8);
    // The magpie arch: over the mast across the whole steerable width.
    const { half, rise } = set.arch;
    const side = CRUISE_DRIFT + FERRY_WIDTH / 2;
    expect(RIVER_Y + 0.5 + rise * (1 - (side / half) ** 2)).toBeGreaterThan(MAST + 0.6);
    for (const m of set.magpies) expect(m.slot[1]).toBeGreaterThan(RIVER_Y);
    expect(ARCH_AT).toBeGreaterThan(LANTERN_SPAN[1]);
  });
  it("floats the lotus lanterns on the ribbon, in the lantern stretch", () => {
    const set = silverRiverSet("high");
    for (const l of set.lotus) {
      expect(l.s).toBeGreaterThanOrEqual(LANTERN_SPAN[0]);
      expect(l.s).toBeLessThanOrEqual(LANTERN_SPAN[1]);
      expect(routeGap(l.x, l.z)).toBeLessThan(RIBBON_HALF);
    }
    // The ribbon starts and ends at the island's lip.
    const p = { x: 0, z: 0, heading: 0 };
    for (const s of RIBBON_SPAN) {
      cruisePoint(s, p);
      expect(Math.abs(p.x - (coastX(FERRY_LANE_Z) + 0.9))).toBeLessThan(0.6);
    }
  });
});

describe("the Silver River's water", () => {
  it("is the basin's water: real uv along the ribbon, no rainbow term", async () => {
    const { riverOut, RIBBON_ACROSS, RIBBON_STEPS } = await import("../src/game/world/korea/HanRiverLife");
    const uv = riverOut.getAttribute("uv"),
      first = 6;
    expect(uv.count).toBe(first + (RIBBON_STEPS + 1) * RIBBON_ACROSS);
    expect(riverOut.getIndex()!.count).toBe(12 + RIBBON_STEPS * (RIBBON_ACROSS - 1) * 6);
    // The material's rainbow glow is zero east of the bridge's jets and
    // under v 0.28 (KoreaWorldEnvironment's riverMaterial).
    const bridgeU = (KOREA_BRIDGE.x + 12) / 74;
    let last = -Infinity;
    for (let i = first; i < uv.count; i++) {
      expect(uv.getY(i)).toBeLessThanOrEqual(0.14 + 1e-6);
      expect(uv.getX(i)).toBeGreaterThanOrEqual(bridgeU + 0.2);
      if ((i - first) % RIBBON_ACROSS === 0) {
        expect(uv.getX(i)).toBeGreaterThanOrEqual(last);
        last = uv.getX(i);
      }
    }
    // It carries on from the channel's lip row.
    expect(uv.getX(first)).toBeCloseTo(uv.getX(3), 5);
  });
});
