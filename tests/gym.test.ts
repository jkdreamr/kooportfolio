import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GYM_REACH, GYM_STATIONS, gymHooks, gymSolids, gymStationAt, gymWorld } from "../src/game/core/gymStations";
import { roomFor } from "../src/game/core/room";
import { HOUSE_PARTITIONS } from "../src/game/core/houseRooms";
import { useGameMode } from "../src/game/core/gameMode";
import { runtime, useGame } from "../src/game/core/store";
import { freshSave } from "../src/shared/save";
import { restPose } from "../src/game/world/character/skeleton";
import { frame, handWorld, fkJoint, solveBody } from "../src/game/world/character/exercisePose";
import { EXERCISES, exercisesAt, solveExercise, type Ctx } from "../src/game/scenes/gym/exercises";
import { buildGym } from "../src/game/scenes/gym/equipment";
import { useGymFloor, CIRCUIT } from "../src/game/scenes/gym/GymFloor";
import { useWorkout, workoutPose } from "../src/game/world/korea/WorkoutYard";
import { exercise as yardExercise, startSet } from "../src/game/core/workout";
import { stampMemory } from "../src/game/core/passport";

const v = new THREE.Vector3(),
  w = new THREE.Vector3();
function ctx(): Ctx {
  return { p: restPose(), t: 0, ph: 0, odd: false, now: 0, dt: 1 / 60, root: new THREE.Vector3(), hand: [null, null], foot: [null, null], toe: [0, 0], axis: "x" };
}
/** Put an exercise's frame on its station (as the view does). */
function onStation(id: string) {
  const e = EXERCISES.find((x) => x.id === id)!;
  const s = GYM_STATIONS.find((x) => x.id === e.station)!;
  const [x, z] = gymWorld(s, ...(e.at ?? [0, 0]));
  frame.x = x;
  frame.z = z;
  frame.heading = s.heading + (e.turn ?? 0);
  return e;
}
/** Exercise frame → world. */
const world = (p: THREE.Vector3, out: THREE.Vector3) => {
  const c = Math.cos(frame.heading),
    s = Math.sin(frame.heading);
  return out.set(frame.x + p.x * c + p.z * s, p.y, frame.z - p.x * s + p.z * c);
};

describe("the gym's list", () => {
  it("has 64 exercises at 29 stations, every one on real equipment", () => {
    expect(GYM_STATIONS).toHaveLength(29);
    expect(EXERCISES).toHaveLength(64);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(64);
    for (const e of EXERCISES) expect(GYM_STATIONS.some((s) => s.id === e.station), e.id).toBe(true);
    for (const s of GYM_STATIONS) expect(exercisesAt(s.id).length, s.id).toBeGreaterThan(0);
  });
  it("includes everything the owner named", () => {
    const named = ["chest-press", "bench-press", "incline-press", "db-fly", "machine-fly", "shoulder-press", "lateral-raise", "lat-pulldown", "seated-row", "pull-up", "dip", "curl", "hammer-curl", "pushdown", "squat", "deadlift", "lunge", "leg-press", "leg-ext", "leg-curl", "calf-raise", "hip-thrust", "plank", "crunch", "russian-twist", "run", "cycle", "row", "jump-rope", "kb-swing", "battle-ropes", "box-jump"];
    for (const id of named) expect(EXERCISES.some((e) => e.id === id), id).toBe(true);
  });
  it("every station stands in the hall, started from open floor outside all equipment", () => {
    const room = roomFor("gym");
    const solids = gymSolids();
    const inside = (x: number, z: number, pad = 0) =>
      solids.some((b) => {
        const dx = x - b.x,
          dz = z - b.z;
        const c = Math.cos(b.turn),
          s = Math.sin(b.turn);
        return Math.abs(dx * c - dz * s) < b.hw + pad && Math.abs(dx * s + dz * c) < b.hd + pad;
      });
    const walls = HOUSE_PARTITIONS.gym ?? [];
    for (const s of GYM_STATIONS) {
      expect(Math.abs(s.x) < room.walkX && s.z > room.minZ && s.z < room.maxZ, s.id).toBe(true);
      const [px, pz] = gymWorld(s, ...s.prompt);
      expect(Math.abs(px) < room.walkX && pz > room.minZ && pz < room.maxZ, `${s.id} prompt`).toBe(true);
      // The prompt is walkable (clear of footprints by the avatar's radius).
      expect(inside(px, pz, 0.3), `${s.id} prompt in furniture`).toBe(false);
      expect(walls.some((p) => Math.abs(px - p.x) < p.width / 2 + 0.3 && Math.abs(pz - p.z) < p.depth / 2 + 0.3), `${s.id} prompt in a wall`).toBe(false);
      expect(gymStationAt(px, pz)?.id).toBe(s.id);
      // No station stands in another's equipment.
      const own = s.solids.length / 4;
      const others = solids.filter((_, i) => {
        let start = 0;
        for (const t of GYM_STATIONS) {
          if (t === s) return i < start || i >= start + own;
          start += t.solids.length / 4;
        }
        return true;
      });
      for (const b of others) {
        const dx = s.x - b.x,
          dz = s.z - b.z;
        const c = Math.cos(b.turn),
          n = Math.sin(b.turn);
        expect(Math.abs(dx * c - dz * n) < b.hw && Math.abs(dx * n + dz * c) < b.hd, `${s.id} inside other equipment`).toBe(false);
      }
    }
    // Far from every prompt, nothing starts.
    expect(gymStationAt(0, 16.5)).toBeUndefined();
    expect(GYM_REACH).toBeLessThanOrEqual(1.2);
  });
  it("builds its equipment once, every implement on the list", () => {
    const g = buildGym();
    for (const s of GYM_STATIONS) expect(g.parts[s.id], s.id).toBeDefined();
    for (const station of Object.values(g.parts))
      for (const part of Object.values(station)) expect(part.i).toBeGreaterThanOrEqual(0);
    const tris = { box: 44, slab: 12, cyl: 40, ball: 80, cone: 16 } as const;
    let statics = 0,
      moving = 0;
    const live = new Set(Object.values(g.parts).flatMap((s) => Object.values(s).map((p) => p.rest)));
    for (const [shape, list] of Object.entries(g.pieces))
      for (const piece of list) {
        if (live.has(piece)) moving += tris[shape as keyof typeof tris];
        else statics += tris[shape as keyof typeof tris];
      }
    // Two shapes: the gym's equipment is two draws.
    expect(g.pieces.box.length + g.pieces.ball.length + g.pieces.cone.length).toBe(0);
    expect(statics).toBeLessThanOrEqual(14000);
    expect(moving).toBeLessThanOrEqual(4000);
  });
});

describe("hands meet the world (exercisePose)", () => {
  it("handWorld matches the Korea yard's own pull-up and dip, on the bar", () => {
    for (const [id, lift, barY] of [["pullup", 0, 1.6], ["pullup", 1, 1.6], ["dip", 0, 0.95], ["dip", 1, 0.95]] as const) {
      const e = yardExercise(id);
      const p = restPose();
      vi.spyOn(performance, "now").mockReturnValue(1e9 + e.repMs / 2);
      useWorkout.setState({ set: { ...startSet(id), repAt: lift ? 1e9 : -Infinity }, since: -1e9 });
      workoutPose(p);
      vi.restoreAllMocks();
      frame.x = e.spot[0];
      frame.z = e.spot[1];
      frame.heading = e.heading;
      for (const side of [1, -1] as const) {
        handWorld(p, side, v);
        // Hanging grips sit on the bar; pressing grips on top of it.
        expect(Math.abs(v.y - barY), `${id} ${lift} y ${v.y}`).toBeLessThan(0.02);
        // The pull-up bar runs along x; the dip bars along z, 0.19 either side.
        const off = id === "pullup" ? Math.abs(v.z - e.spot[1]) : Math.abs(Math.abs(v.x - e.spot[0]) - 0.19);
        expect(off, `${id} ${lift} off the bar`).toBeLessThan(0.03);
      }
    }
  });

  it.each(EXERCISES.map((e) => e.id))("%s: hands and feet reach their marks at rest, mid and top", (id) => {
    const e = onStation(id);
    for (const [t, ph] of [[0, 0], [0.5, 0.25], [1, 0.5], [0.5, 0.75]]) {
      for (const odd of [false, true]) {
        const c = ctx();
        c.t = t;
        c.ph = ph;
        c.odd = odd;
        solveExercise(e, c);
        const p = c.p;
        for (const k of ["kneeL", "kneeR"] as const) {
          expect(p[k], `${id} ${k} ${t}`).toBeGreaterThan(-0.05);
          expect(p[k], `${id} ${k} ${t}`).toBeLessThan(2.7);
        }
        for (const k of ["elbowL", "elbowR"] as const) {
          expect(p[k], `${id} ${k} ${t}`).toBeGreaterThan(-0.01);
          expect(p[k], `${id} ${k} ${t}`).toBeLessThan(2.8);
        }
        for (const i of [0, 1] as const) {
          const h = c.hand[i];
          if (h) {
            handWorld(p, i ? -1 : 1, v, c.root.x, c.root.z);
            expect(v.distanceTo(world(h, w)), `${id} hand ${i} t=${t} ph=${ph}`).toBeLessThan(0.03);
          }
          const f = c.foot[i];
          if (f) {
            solveBody(p, c.root.x, c.root.z);
            handWorld(p, 1, v, c.root.x, c.root.z);
            fkJoint(i ? "ankleR" : "ankleL", v);
            expect(v.distanceTo(world(f, w)), `${id} foot ${i} t=${t} ph=${ph}`).toBeLessThan(0.03);
          }
        }
        // Nobody sinks through the floor.
        solveBody(p, c.root.x, c.root.z);
        handWorld(p, 1, v, c.root.x, c.root.z);
        for (const j of ["ankleL", "ankleR", "head", "pelvis"] as const) expect(fkJoint(j, v).y, `${id} ${j}`).toBeGreaterThan(0.17);
      }
    }
  });

  it("alternating exercises swap sides by rep parity", () => {
    const e = onStation("hammer-curl");
    const a = ctx(),
      b = ctx();
    a.t = b.t = 1;
    a.odd = true;
    solveExercise(e, a);
    solveExercise(e, b);
    expect(a.p.elbowL).toBeGreaterThan(a.p.elbowR + 0.5);
    expect(b.p.elbowR).toBeGreaterThan(b.p.elbowL + 0.5);
  });
});

describe("a set at the gym", () => {
  let clock = 1000;
  beforeEach(() => {
    clock = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    useGameMode.setState({ active: null });
    useGame.setState({ scene: "gym", world: "stanford", paused: false, panel: "none", traveling: false, near: "", save: freshSave() });
    runtime.x = 0;
    runtime.z = -16.4;
  });
  afterEach(() => {
    useGameMode.setState({ active: null });
    vi.restoreAllMocks();
  });

  it("the interact key starts a station; each press is one rep, as many as you like", () => {
    gymHooks.begin!("dumbbells");
    expect(useGameMode.getState().active?.id).toBe("gym");
    expect(useGymFloor.getState()).toMatchObject({ station: "dumbbells", exercise: "curl" });
    expect(useGymFloor.getState().set!.reps).toBe(0);
    for (let i = 0; i < 20; i++) {
      clock += 120;
      gymHooks.rep!();
    }
    expect(useGymFloor.getState().set!.reps).toBe(20);
    expect(useGame.getState().save.bests?.["gym.reps"]).toBe(20);
    // Escape (the mode ending any way) clears the set.
    useGameMode.setState({ active: null });
    expect(useGymFloor.getState().station).toBeNull();
  });

  it("ten different exercises in one visit earn the Circuit stamp", () => {
    const ids = EXERCISES.filter((e) => e.unit !== "breath").slice(0, CIRCUIT);
    for (const e of ids) {
      useGameMode.setState({ active: null });
      gymHooks.begin!(e.station);
      const st = useGymFloor.getState();
      if (st.exercise !== e.id) useGymFloor.setState({ exercise: e.id, set: { ...st.set!, id: e.id } });
      clock += 500;
      gymHooks.rep!();
    }
    expect(useGame.getState().save.memories).toContain(stampMemory("stanford.circuit"));
  });
});
