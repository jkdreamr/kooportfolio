import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HOUSE_PARTITIONS, findInteriorPath, freeNear, inFurniture, moveInterior, roomFloorAt, setRoomExtraSolids, setRoomSolids } from "../src/game/core/houseRooms";
import { DEFAULT_REACH } from "../src/game/core/interactables";
import { roomFor } from "../src/game/core/room";
import { ROOM_LIFE, buildRoomLife } from "../src/game/scenes/life/rooms";
import { roomDressingSolids } from "../src/game/scenes/RoomDressing";
import { roomFurnitureSolids } from "../src/game/scenes/roomFurniture";
import { GYM_DECOR, GYM_REACH, GYM_STATIONS, gymWorld } from "../src/game/core/gymStations";

/** What RoomLife registers for a room: its kit plus the older dressing. */
const solidsOf = (id: string) => [
  ...buildRoomLife(id)!.solids,
  ...roomDressingSolids(sceneOf(id)),
  // Added by the interior's lazily loaded layer (setRoomExtraSolids).
  ...roomFurnitureSolids(sceneOf(id)),
];

const sceneOf = (roomId: string) => (roomId === "theater-korea" ? "theater" : roomId);
const ROOMS = Object.keys(ROOM_LIFE);

/** Every floor cell (0.25 m grid) a walker can reach from the spawn point. */
function reachable(scene: string) {
  const room = roomFor(scene);
  const grid = 0.25;
  const start: [number, number] = [0, room.spawnZ];
  const seen = new Map<string, [number, number]>([["0,0", start]]);
  const queue: [number, number][] = [[0, 0]];
  for (let head = 0; head < queue.length; head++) {
    const [i, j] = queue[head];
    const from = seen.get(`${i},${j}`)!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di,
        nj = j + dj,
        key = `${ni},${nj}`;
      if (seen.has(key)) continue;
      const to: [number, number] = [start[0] + ni * grid, start[1] + nj * grid];
      if (Math.abs(to[0]) > room.walkX || to[1] < room.minZ || to[1] > room.maxZ) continue;
      const moved = moveInterior(scene, from[0], from[1], to[0] - from[0], to[1] - from[1]);
      if (Math.hypot(moved[0] - to[0], moved[1] - to[1]) > 1e-6) continue;
      seen.set(key, to);
      queue.push([ni, nj]);
    }
  }
  return [...seen.values()];
}

afterEach(() => {
  for (const id of ROOMS) setRoomSolids(sceneOf(id), null);
});

describe("furniture is solid", () => {
  it.each(ROOMS)("%s: big furniture has footprints", (id) => {
    const kit = buildRoomLife(id)!;
    expect(kit.solids.length).toBeGreaterThan(5);
    // Thin (low tier) rooms collide exactly like full ones.
    expect(buildRoomLife(id, { thin: true })!.solids.length).toBe(kit.solids.length);
  });

  it.each(ROOMS)("%s: every prop, the door and the room's middle stay reachable", (id) => {
    const scene = sceneOf(id);
    const kit = buildRoomLife(id)!;
    setRoomSolids(scene, solidsOf(id));
    const room = roomFor(scene);
    const cells = reachable(scene);
    const near = (x: number, z: number, reach: number) => cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) <= reach);
    const unreachable = kit.props.filter((prop) => !near(prop.x, prop.z, (prop.reach ?? DEFAULT_REACH) - 0.15)).map((p) => p.id);
    expect(unreachable).toEqual([]);
    // The exit doorway is clear, and so is the interior spot (0, -2).
    expect(near(0, room.doorZ - 0.6, 0.6)).toBe(true);
    // (The Go table and the bench press stand on that spot; their prompts
    // reach 2.5 m from it.)
    if (scene !== "secret") expect(near(0, -2, scene === "go" ? 2.4 : 1.2)).toBe(true);
    // No reachable cell is inside a footprint.
    expect(cells.filter(([x, z]) => inFurniture(scene, x, z))).toEqual([]);
  });

  it.each(ROOMS)("%s: tapping any prop walks to it without ending inside furniture", (id) => {
    const scene = sceneOf(id);
    const kit = buildRoomLife(id)!;
    setRoomSolids(scene, solidsOf(id));
    const room = roomFor(scene);
    for (const prop of kit.props) {
      if (prop.action.type === "sit") continue;
      let position: [number, number] = [0, room.spawnZ];
      const route = findInteriorPath(scene, position, [prop.x, prop.z]);
      for (const target of route) position = moveInterior(scene, ...position, target[0] - position[0], target[1] - position[1]);
      expect(inFurniture(scene, ...position), prop.id).toBe(false);
    }
  });

  it.each(ROOMS)("%s: a seated player can always stand and walk away", (id) => {
    const scene = sceneOf(id);
    const kit = buildRoomLife(id)!;
    setRoomSolids(scene, solidsOf(id));
    for (const prop of kit.props) {
      if (prop.action.type !== "sit") continue;
      const { seat, face } = prop.action;
      // Standing up lands on free floor (beside a coffee table, not in it)...
      const stand: [number, number] = [seat[0] + Math.sin(face) * 0.9, seat[2] + Math.cos(face) * 0.9];
      const [sx, sz] = inFurniture(scene, ...stand) ? freeNear(scene, ...stand)! : stand;
      expect(inFurniture(scene, sx, sz), prop.id).toBe(false);
      // ...and from the seat itself some direction always walks free.
      const free = [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
        let [x, z] = [seat[0], seat[2]];
        for (let n = 0; n < 40; n++) [x, z] = moveInterior(scene, x, z, Math.sin(face + i * 0.785) * 0.05, Math.cos(face + i * 0.785) * 0.05);
        return !inFurniture(scene, x, z);
      });
      expect(free, prop.id).toBe(true);
    }
  });
});

describe("walls", () => {
  it.each(ROOMS)("%s: no furniture stands in a wall or partition", (id) => {
    const scene = sceneOf(id);
    const hits: string[] = [];
    for (const wall of HOUSE_PARTITIONS[scene] ?? [])
      for (const s of solidsOf(id)) {
        const c = Math.abs(Math.cos(s.turn)),
          n = Math.abs(Math.sin(s.turn));
        const ex = s.hw * c + s.hd * n,
          ez = s.hw * n + s.hd * c;
        if (Math.abs(s.x - wall.x) < ex + wall.width / 2 - 0.02 && Math.abs(s.z - wall.z) < ez + wall.depth / 2 - 0.02)
          hits.push(`${s.x.toFixed(1)},${s.z.toFixed(1)} in wall at ${wall.x.toFixed(1)},${wall.z.toFixed(1)}`);
      }
    expect(hits).toEqual([]);
  });
});

describe("oriented footprints", () => {
  it("blocks the office sofa from every side and slides along it", () => {
    setRoomSolids("office", solidsOf("office"));
    // The lounge sofa sits at (-7.2, 6.4), 3.4 m wide and facing the door.
    const [, z] = moveInterior("office", -7.2, 9, 0, -4);
    expect(z).toBeGreaterThan(6.4 + 0.62 + 0.3);
    const [, zBack] = moveInterior("office", -7.2, 4, 0, 4);
    expect(zBack).toBeLessThan(6.4 - 0.62 - 0.3);
    expect(inFurniture("office", -7.2, 6.4)).toBe(true);
  });
  it("turns with the furniture (the deal table runs along z)", () => {
    setRoomSolids("office", solidsOf("office"));
    // Rotated a quarter turn: 4 m long in z, 1.3 m in x.
    expect(inFurniture("office", 7.4, 10.4 + 1.8)).toBe(true);
    expect(inFurniture("office", 7.4 + 0.9, 10.4)).toBe(true);
    expect(inFurniture("office", 7.4 + 1.8, 10.4 + 1.8)).toBe(false);
    expect(inFurniture("office", 7.4 + 1.2, 10.4 - 2.6)).toBe(false);
  });
  it("never walks into furniture under a random walk", () => {
    for (const id of ROOMS) {
      const scene = sceneOf(id);
      setRoomSolids(scene, solidsOf(id));
      let [x, z] = [0, roomFor(scene).spawnZ];
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
      let heading = 0;
      for (let i = 0; i < 3000; i++) {
        heading += rand() * 0.6;
        [x, z] = moveInterior(scene, x, z, Math.sin(heading) * 0.25, Math.cos(heading) * 0.25);
        if (inFurniture(scene, x, z)) throw new Error(`${id}: inside furniture at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
      setRoomSolids(scene, null);
    }
  });
});

/** Flat floor boxes drawn outside the kits (Interior.tsx mats, HouseRooms.tsx
 * rugs, RoomDressing.tsx mats), as [x, z, w, d]. The kitchen's tiled floors
 * are floors: rugs lie on them, 2.5 cm and more above. */
function fixedMats(scene: string): [number, number, number, number][] {
  const room = roomFor(scene);
  const mats: [number, number, number, number][] = [[0, room.doorZ, 3, 2]];
  if (!["badminton", "go", "theater", "gym"].includes(scene)) mats.push([0, -2, 4.2, 3]);
  if (scene === "kappa") mats.push([-5, 6.8, 9.6, 9.1], [6.5, 6.3, 6.9, 8.7]);
  if (scene === "boathouse") mats.push([0, -14.4, 5, 6]);
  return mats;
}

describe("floor coverings never share a plane", () => {
  it.each(ROOMS)("%s: rugs clear the boards and never overlap another covering", (id) => {
    const kit = buildRoomLife(id)!;
    expect(kit.coverings.length).toBeGreaterThan(0);
    // Every rug's base layer (a 3 cm slab or disc) is lifted: the visible top
    // clears the floorboards (0.071) by 5 cm and stays under the feet (0.18).
    const base = kit.statics.filter((p) => p.p[1] < 0.2 && Math.abs(p.s[1] - 0.03) < 1e-6 && Math.max(p.s[0], p.s[2]) > 1.2);
    for (const p of base) {
      expect(p.p[1] + 0.015).toBeGreaterThanOrEqual(0.071 + 0.05 - 1e-9);
      expect(p.p[1] + 0.04).toBeLessThan(0.18);
    }
    const all = [
      ...kit.coverings.map((c) => ({ ...c, what: `rug ${c.x.toFixed(1)},${c.z.toFixed(1)}` })),
      ...fixedMats(sceneOf(id)).map(([x, z, w, d]) => ({ x, z, ex: w / 2, ez: d / 2, what: `mat ${x},${z}` })),
    ];
    const overlaps: string[] = [];
    for (let i = 0; i < kit.coverings.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i],
          b = all[j];
        if (Math.abs(a.x - b.x) < a.ex + b.ex - 0.02 && Math.abs(a.z - b.z) < a.ez + b.ez - 0.02) overlaps.push(`${a.what} / ${b.what}`);
      }
    expect(overlaps).toEqual([]);
  });
});

describe("the rooms' own furniture", () => {
  const OWN = ["kitchen", "go", "writing", "theater", "secret", "music", "math", "gym"];
  it.each(OWN)("%s: the furniture its component draws has footprints", (scene) => {
    expect(roomFurnitureSolids(scene).length).toBeGreaterThan(1);
    // Added as extras, they block on top of whatever the kit registered.
    const [first] = roomFurnitureSolids(scene);
    setRoomSolids(scene, []);
    expect(inFurniture(scene, first.x, first.z)).toBe(false);
    setRoomExtraSolids(scene, roomFurnitureSolids(scene));
    expect(inFurniture(scene, first.x, first.z)).toBe(true);
    setRoomSolids(scene, []);
    expect(inFurniture(scene, first.x, first.z)).toBe(true);
    setRoomExtraSolids(scene, null);
  });
  it.each([
    ["kitchen", 0, 2.4, "the long service counter"],
    ["kitchen", -1.8, -4, "the prep island"],
    ["go", -1.5, -3, "the board table"],
    ["writing", 0, -4, "the writing desk"],
    ["theater", -5.8, -1.5, "a row of seats"],
    ["theater", 0, -9.7, "the stage"],
    ["secret", -6.2, -6, "the platinum display"],
    ["music", -7.7, -8, "a stage speaker"],
    ["math", 14, -16.2, "a proof machine"],
    ["gym", 0, -18.2, "the dumbbell rack"],
  ] as const)("%s: (%d, %d) is solid: %s", (scene, x, z, what) => {
    const id = Object.keys(ROOM_LIFE).find((room) => sceneOf(room) === scene)!;
    setRoomSolids(scene, solidsOf(id));
    expect(inFurniture(scene, x, z), what).toBe(true);
    const room = roomFor(scene);
    // Walking straight at it from the front stops outside it.
    const [, stop] = moveInterior(scene, x, Math.min(room.maxZ, z + 6), 0, -6);
    expect(inFurniture(scene, x, stop)).toBe(false);
    expect(stop).toBeGreaterThan(z);
  });
});

describe("the packed gym", () => {
  it("every station's prompt is reachable on foot, past all the equipment and decor", () => {
    setRoomSolids("gym", solidsOf("gym"));
    const cells = reachable("gym");
    const far = GYM_STATIONS.filter((st) => {
      const [x, z] = gymWorld(st, ...st.prompt);
      return !cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < GYM_REACH - 0.2);
    }).map((st) => st.id);
    expect(far).toEqual([]);
    // The centre aisle from the door to the divider stays open.
    for (let z = -4; z <= 16; z += 1) expect(inFurniture("gym", 0, z), `aisle z ${z}`).toBe(false);
    // Decor stands on the floor, in the hall.
    const room = roomFor("gym");
    for (const [kind, x, z] of GYM_DECOR) expect(Math.abs(x) <= room.walkX + 0.5 && z >= room.minZ - 0.5 && z <= room.maxZ, kind).toBe(true);
  });
});

describe("nothing at body height to walk through", () => {
  it("the Math Lab's proof floor lifts the walker onto its top (0.43) and its tiles (0.72)", () => {
    expect(roomFloorAt("math", 1.25, -0.75) + 0.18).toBeCloseTo(0.43, 5);
    expect(roomFloorAt("math", 0, -2) + 0.18).toBeCloseTo(0.72, 5);
    expect(roomFloorAt("math", 2.5, 0.5) + 0.18).toBeCloseTo(0.72, 5);
    expect(roomFloorAt("math", 0, 4)).toBe(0);
    expect(roomFloorAt("office", 0, -2)).toBe(0);
  });
  /** Every kit piece standing in the walker's way at body height (top at
   * 0.5 m or more, bottom under 1.25 m, 0.36 m across or more, clear of the
   * hall's walls by 0.45 m) must stand in a footprint: a chair, a stool, a
   * lamp, a basket of sacks. Wall-hung decor and things on tables are
   * covered by the walls and the tables. */
  it.each(ROOMS)("%s: every kit piece at body height stands in a footprint", (id) => {
    const scene = sceneOf(id);
    const kit = buildRoomLife(id)!;
    setRoomSolids(scene, solidsOf(id));
    const room = roomFor(scene);
    const parts = [
      ...kit.statics,
      ...kit.props.flatMap((prop) =>
        prop.parts.map((part) => {
          const c = Math.cos(prop.turn),
            s = Math.sin(prop.turn);
          const [x, y, z] = part.p.map((v) => v * prop.scale);
          return { ...part, p: [prop.x + x * c + z * s, prop.y + y, prop.z - x * s + z * c], s: part.s.map((v) => v * prop.scale) };
        }),
      ),
    ];
    const open: string[] = [];
    for (const part of parts) {
      if (Math.abs(part.r[0]) > 0.2 || Math.abs(part.r[2]) > 0.2) continue;
      const h = part.shape === "ball" ? part.s[1] : part.s[1] / 2;
      const across = part.shape === "box" || part.shape === "slab" ? Math.max(part.s[0], part.s[2]) : Math.max(part.s[0], part.s[2]) * 2;
      if (part.p[1] + h < 0.5 || part.p[1] - h > 1.25 || across < 0.36) continue;
      const [x, , z] = part.p;
      if (Math.abs(x) > room.walkX - 0.45 || z < room.minZ + 0.45 || z > room.maxZ - 0.45) continue;
      if (inFurniture(scene, x, z)) continue;
      // A wall or partition there: the mover refuses a step onto it.
      const [mx] = moveInterior(scene, x + 0.01, z, -0.01, 0);
      if (Math.abs(mx - x) > 1e-6) continue;
      open.push(`${part.shape} ${part.c} at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
    expect(open).toEqual([]);
  });

  /**
   * The same, measured in the live rooms: tests/fixtures/room-open.json is
   * written by scripts/qa/walk-solids.mjs (its rooms pass) over every floor
   * cell the walker reaches. Each touching cluster of four cells or more
   * must be gone or listed here with a reason.
   */
  type Open = { cells: number; box: number[]; low: number; what: string[]; at?: number[] };
  const roomOpen = JSON.parse(readFileSync(new URL("./fixtures/room-open.json", import.meta.url), "utf8")) as Record<string, Open[]>;
  it("every room was measured", () => expect(Object.keys(roomOpen).sort()).toEqual([...ROOMS].sort()));
  it.each(ROOMS)("%s: every open cluster is solid or reviewed", (id) => {
    const bad = (roomOpen[id] ?? []).filter((c) => c.cells >= 4 && !ROOM_OPEN_REVIEWED.some((entry) => entry.match(c, id)));
    expect(bad).toEqual([]);
  });
});

/** Open clusters in the live rooms, reviewed by eye (screenshots in the
 * walk audits): what the walker may pass through or under, and why. */
/** Width and depth of a cluster's "what" ("... 0.98x0.4x0.67"). */
const across = (what: string) => {
  const m = / (\d+(?:\.\d+)?)x[\d.]+x(\d+(?:\.\d+)?)/.exec(what);
  return m ? Math.max(Number(m[1]), Number(m[2])) : Infinity;
};
const ROOM_OPEN_REVIEWED: { why: string; match: (c: Open2, room: string) => boolean }[] = [
  {
    why: "overhead: shelves, wall decor, lamp shades and hanging plants at or above 1.25 m (the avatar stands 1.31 m)",
    match: (c) => c.low >= 1.25,
  },
  {
    why: "knee-low clutter under 0.45 m and a metre across at most (a waste basket, a dropped duffel, wellies, a kettlebell): brushed past, like the village's small planting",
    match: (c) => c.low <= 0.45 && c.what.every((w) => across(w) <= 1),
  },
  {
    why: "a potted plant's leaves reaching past its pot (soft foliage; the pot is solid)",
    match: (c) => c.cells <= 8 && c.what.every((w) => /(Sphere #(537943|719b51)|Icosahedron 0\.\d+x0\.8x)/.test(w)),
  },
  {
    why: "the Beat Lab's four beat pads: its rhythm game is played standing among them (the room's game spot, (0, -2), is between two)",
    match: (c, room) => room === "music" && c.what.every((w) => /Cylinder #(7699bb|75a59a|bf8791|aa9cc0) /.test(w)),
  },
  {
    why: "the badminton opponent (a figure in red with a racket, standing at the far baseline): the court game owns its place",
    match: (c, room) => room === "badminton" && /#c45e44/.test(c.what[0]),
  },
];
type Open2 = { cells: number; box: number[]; low: number; what: string[]; at?: number[] };
