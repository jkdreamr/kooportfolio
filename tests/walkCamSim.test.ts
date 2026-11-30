import { beforeEach, describe, expect, it } from "vitest";
import { makeViewPose } from "../src/game/engine/view";
import { walkCamHints, walkLook, walkLookDrag, type CamCtx } from "../src/game/core/walkLook";
import { stepVelocity } from "../src/game/core/walkMotion";
import { CAM, cam, stepWalkCam, walkEnv } from "../src/game/world/walkCam";
import { stepLatch, whisker } from "../src/game/world/walkRig";

/** A headless walk: scripted target velocities, the real camera brain. */
type Box = [number, number, number, number, number];
const inBox = (b: Box, x: number, z: number, y: number) =>
  Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[3] && y < b[4];
function scene(hard: Box[], soft: Box[] = []) {
  walkEnv.hard = (x, z, y) => y < -0.3 || hard.some((b) => inBox(b, x, z, y));
  walkEnv.all = (x, z, y) => walkEnv.hard(x, z, y) || soft.some((b) => inBox(b, x, z, y));
}
type Frame = { t: number; az: number; el: number; cam: [number, number, number]; reach: number; cut: number; tx: number; ty: number; tz: number };
function run(
  seconds: number,
  fps: number,
  velocity: (t: number) => [number, number],
  { start = [0, 0] as [number, number], heading = 0, look }: { start?: [number, number]; heading?: number; look?: (t: number, dt: number) => void } = {},
) {
  const out = makeViewPose(),
    dt = 1 / fps,
    v = { vx: 0, vz: 0 },
    frames: Frame[] = [];
  const c: CamCtx = { feet: { x: start[0], y: 0.18, z: start[1] }, reach: 5, fov: 50, base: 0, snap: true, toggle: false, village: 0, sat: 0 };
  walkEnv.heading = heading;
  for (let i = 0; i * dt < seconds; i++) {
    const t = i * dt;
    const [tx, tz] = velocity(t);
    stepVelocity(v, tx, tz, dt);
    c.feet.x += v.vx * dt;
    c.feet.z += v.vz * dt;
    if (Math.hypot(tx, tz) > 0.1) walkEnv.heading = Math.atan2(tx, tz);
    walkEnv.vx = v.vx;
    walkEnv.vz = v.vz;
    walkLook.idle += dt;
    look?.(t, dt);
    stepWalkCam(out, c, dt);
    c.snap = false;
    frames.push({
      t,
      az: Math.atan2(out.direction.x, out.direction.z),
      el: Math.asin(out.direction.y),
      cam: [out.target.x + out.direction.x * out.distance, out.target.y + out.direction.y * out.distance, out.target.z + out.direction.z * out.distance],
      reach: cam.dist.value - cam.soft.value,
      cut: cam.cut,
      tx: out.target.x,
      ty: out.target.y,
      tz: out.target.z,
    });
  }
  return { frames, feet: c.feet };
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Comfort metrics over a run: peak yaw rate / acceleration (rad/s, rad/s²),
 * peak elevation step (° per 1/60 s), peak camera acceleration (u/s²). */
function comfort(frames: Frame[], fps: number) {
  const dt = 1 / fps;
  let rate = 0,
    accel = 0,
    elev = 0,
    move = 0;
  // From a quarter second in (the first frames start from a snap).
  for (let i = Math.max(2, Math.ceil(0.25 * fps)); i < frames.length; i++) {
    const r1 = wrap(frames[i].az - frames[i - 1].az) / dt,
      r0 = wrap(frames[i - 1].az - frames[i - 2].az) / dt;
    rate = Math.max(rate, Math.abs(r1));
    accel = Math.max(accel, Math.abs(r1 - r0) / dt);
    elev = Math.max(elev, (Math.abs(frames[i].el - frames[i - 1].el) * 180) / Math.PI / (60 * dt));
    let a2 = 0;
    for (let k = 0; k < 3; k++) a2 += (frames[i].cam[k] - 2 * frames[i - 1].cam[k] + frames[i - 2].cam[k]) ** 2;
    if (Math.sqrt(a2) / dt / dt > move && process.env.DBG) console.log("move", i, frames[i].t.toFixed(3), (Math.sqrt(a2) / dt / dt).toFixed(1), frames[i].reach.toFixed(3), frames[i].el.toFixed(4), frames[i].cam.map((v) => v.toFixed(3)).join(","));
    move = Math.max(move, Math.sqrt(a2) / dt / dt);
  }
  return { rate, accel, elev, move };
}

beforeEach(() => {
  scene([]);
  walkEnv.clear = (_, preferred) => preferred;
  walkEnv.side = (target, az, el, d) => whisker(target, az, el, d, walkEnv.hard, true);
  walkEnv.behind = true;
  walkEnv.lock = walkEnv.reduced = false;
  walkEnv.pathAz = NaN;
  walkEnv.talk.active = false;
  walkLook.yaw = walkLook.moveYaw = walkLook.pitch = 0;
  walkLook.idle = 9;
  cam.pops = 0;
});

describe("walk camera: comfort on open ground", () => {
  for (const fps of [30, 60, 144])
    it(`${fps} Hz: follows a 90° turn gently, behind, with no overshoot`, () => {
      // North 2 s, then east 4 s.
      const { frames } = run(6, fps, (t) => (t < 2 ? [0, 4.6] : [4.6, 0]));
      const m = comfort(frames, fps);
      expect(m.rate).toBeLessThanOrEqual(walkCamHints.followCap + 0.02);
      expect(m.accel).toBeLessThanOrEqual(CAM.yawAccel * 1.05 + (fps === 30 ? 1 : 0));
      expect(m.move).toBeLessThan(45);
      // Ends behind the walker (camera azimuth = heading + π = −π/2).
      const end = frames.at(-1)!.az;
      expect(Math.abs(wrap(end + Math.PI / 2))).toBeLessThan(0.06);
      // Monotonic approach: never past the target.
      for (const f of frames.filter((f) => f.t > 2)) expect(wrap(f.az + Math.PI / 2)).toBeLessThan(0.01);
    });
  it("never turns while walking at the camera, and keeps still standing", () => {
    const { frames } = run(3, 60, (t) => (t < 0.01 ? [0, 0] : [0, -4.6]));
    for (const f of frames) expect(Math.abs(wrap(f.az - Math.PI))).toBeLessThan(1e-9);
    const still = run(10, 60, (t) => (t < 1 ? [0, 4.6] : [0, 0])).frames;
    const last = still.at(-1)!;
    // After settling, the pose is bit-identical frame to frame.
    const settled = still.findIndex((f, i) => i > 0 && f.t > 1 && still.slice(i).every((g) => g.cam.every((v, k) => v === last.cam[k])));
    expect(settled).toBeGreaterThan(0);
    expect(still[settled].t).toBeLessThan(4);
  });
  it("waits after a hand turn, then comes round", () => {
    const { frames } = run(4, 60, () => [0, 4.6], {
      look: (t) => {
        if (t < 0.5) walkLookDrag(4, 0);
      },
    });
    const after = frames.find((f) => f.t > 0.5)!.az;
    // Untouched until followWait (1.2 s) has passed since the last drag.
    expect(Math.abs(wrap(frames.find((f) => f.t > 1.6)!.az - after))).toBeLessThan(1e-6);
    expect(Math.abs(wrap(frames.at(-1)!.az - Math.PI))).toBeLessThan(Math.abs(wrap(after - Math.PI)));
  });
  it("is off with the setting off, in lock mode and under reduced motion", () => {
    for (const set of [() => (walkEnv.behind = false), () => (walkEnv.lock = true), () => (walkEnv.reduced = true)]) {
      set();
      const { frames } = run(3, 60, (t) => (t < 0.5 ? [0, 4.6] : [4.6, 0]));
      expect(Math.abs(wrap(frames.at(-1)!.az - Math.PI))).toBeLessThan(1e-9);
      walkEnv.behind = true;
      walkEnv.lock = walkEnv.reduced = false;
    }
  });
});

describe("walk camera: collision without pops", () => {
  it("passes a row of posts without pumping", () => {
    // Posts every 2 m, 1.2 m to the walker's left; camera 30° off behind.
    const posts: Box[] = Array.from({ length: 30 }, (_, i) => [-1.5, i * 2 - 10, 0.3, 0.3, 2.4]);
    scene([], posts);
    walkEnv.behind = false;
    const { frames } = run(6, 60, () => [0, 4.6], {
      look: (t) => {
        if (t > 0 && t < 0.02) walkLook.yaw = wrap(Math.PI + 0.5);
      },
    });
    const boom = frames.slice(30).map((f) => f.reach);
    expect(Math.max(...boom) - Math.min(...boom)).toBeLessThanOrEqual(0.9);
    expect(cam.pops).toBe(0);
  });
  it("eases in before a wall and never cuts more than 0.15", () => {
    for (const speed of [4.6, 8.5]) {
      // A wall across the path behind-left: walking north past its corner.
      scene([[-4, -3, 3, 0.5, 6]]);
      walkEnv.behind = false;
      cam.pops = 0;
      const { frames } = run(4, 60, () => [0, speed], { start: [0, -8] });
      for (let i = 1; i < frames.length; i++) {
        expect(frames[i].cut).toBeLessThanOrEqual(0.15);
        expect(frames[i - 1].reach - frames[i].reach).toBeLessThanOrEqual(0.12 * Math.max(1, speed / 4.6) + 1e-9);
        expect(frames[i].reach - frames[i - 1].reach).toBeLessThanOrEqual(0.06 + 1e-9);
      }
      expect(cam.pops).toBe(0);
    }
  });
  it("keeps the lens out of hard solids at every frame", () => {
    const walls: Box[] = [[-3, 2, 0.5, 6, 5], [3, 2, 0.5, 6, 5]];
    scene(walls);
    // Up a 6 m lane between two walls, out of its end and round the corner.
    const { frames } = run(5, 60, (t) => (t < 2.5 ? [0, 4.6] : t < 3.5 ? [4.6, 0] : [0, -4.6]), { start: [0, -2] });
    for (const f of frames) expect(walkEnv.hard(f.cam[0], f.cam[2], f.cam[1])).toBe(false);
  });
});

describe("walk camera: looking up", () => {
  it("lifts the look point past −4° and keeps the lens above the ground", () => {
    let prevY = NaN;
    for (let p = 0; p >= -50; p -= 2) {
      const { frames } = run(0.5, 60, () => [0, 0], {
        look: (t) => {
          if (t > 0) {
            walkLook.pitch = (p * Math.PI) / 180;
            walkLook.idle = 0;
          }
        },
      });
      const f = frames.at(-1)!;
      expect(f.cam[1]).toBeGreaterThanOrEqual(0.35 - 1e-6);
      if (Number.isFinite(prevY)) expect(Math.abs(f.cam[1] - prevY)).toBeLessThan(0.3);
      prevY = f.cam[1];
      // The look direction rises with the pitch.
      if (p <= -40) expect(f.ty - f.cam[1]).toBeGreaterThan(0);
    }
  });
});

describe("the movement latch", () => {
  it("keeps W's world direction through the camera's own turns; a new input rejoins", () => {
    walkLook.yaw = walkLook.moveYaw = 0.3;
    stepLatch(0, -1);
    walkLook.yaw = 1.7; // auto-follow, avoidance
    stepLatch(0, -1);
    expect(walkLook.moveYaw).toBe(0.3);
    stepLatch(1, 0); // D: a new input
    expect(walkLook.moveYaw).toBe(1.7);
    walkLook.yaw = 2;
    stepLatch(0, 0);
    expect(walkLook.moveYaw).toBe(2);
    walkLookDrag(10, 0); // a hand turn writes both
    expect(walkLook.moveYaw).toBe(walkLook.yaw);
  });
});

describe("walk camera: a wall end sweeping onto the boom", () => {
  it("is met at the slide limit, not cut", () => {
    for (const speed of [4.6, 8.5]) {
      scene([[-4, -3, 3, 0.5, 6]]);
      walkEnv.behind = false;
      cam.pops = 0;
      // The camera trails 40° off behind, so the wall's end crosses the boom.
      const { frames } = run(3, 60, () => [0, speed], {
        start: [0, -8],
        look: (t) => {
          if (t > 0 && t < 0.02) walkLook.yaw = wrap(Math.PI + 0.7);
        },
      });
      let worst = 0;
      for (const f of frames) worst = Math.max(worst, f.cut);
      expect(worst, `speed ${speed}`).toBeLessThanOrEqual(0.15);
    }
  });
});

describe.runIf(!!process.env.WALK_METRICS)("comfort metrics (report)", () => {
  it("prints", () => {
    const rows: Record<string, unknown> = {};
    const add = (name: string, f: Frame[], fps = 60) => {
      const m = comfort(f, fps);
      const reach = f.slice(15).map((x) => x.reach);
      let inStep = 0, outStep = 0, elevMax = 0, elevMin = 9;
      for (let i = 1; i < f.length; i++) { inStep = Math.max(inStep, f[i - 1].reach - f[i].reach); outStep = Math.max(outStep, f[i].reach - f[i - 1].reach); }
      for (const x of f) { elevMax = Math.max(elevMax, x.el); elevMin = Math.min(elevMin, x.el); }
      rows[name] = { yawRate: +m.rate.toFixed(2), yawAccel: +m.accel.toFixed(2), camAccel: +m.move.toFixed(1), elevDegPerFrame: +m.elev.toFixed(2), reachRange: +(Math.max(...reach) - Math.min(...reach)).toFixed(2), reachInPerFrame: +inStep.toFixed(3), reachOutPerFrame: +outStep.toFixed(3), pops: cam.pops, fov: +cam.fov.toFixed(1), roll: 0 };
      cam.pops = 0;
    };
    add("turn90", run(6, 60, (t) => (t < 2 ? [0, 4.6] : [4.6, 0])).frames);
    add("turn90-sprint", run(6, 60, (t) => (t < 2 ? [0, 8.5] : [8.5, 0])).frames);
    add("u-turn", run(6, 60, (t) => (t < 2 ? [0, 4.6] : [0, -4.6])).frames);
    add("start-stop", run(4, 60, (t) => (t < 2 ? [0, 4.6] : [0, 0])).frames);
    scene([], Array.from({ length: 30 }, (_, i) => [-1.5, i * 2 - 10, 0.3, 0.3, 2.4] as Box));
    add("colonnade", run(6, 60, () => [0, 4.6], { look: (t) => { if (t > 0 && t < 0.02) walkLook.yaw = wrap(Math.PI + 0.5); } }).frames);
    scene([[-3, 2, 0.5, 6, 5], [3, 2, 0.5, 6, 5]]);
    add("lane-and-corner", run(5, 60, (t) => (t < 2.5 ? [0, 4.6] : t < 3.5 ? [4.6, 0] : [0, -4.6]), { start: [0, -2] }).frames);
    scene([[-4, -3, 3, 0.5, 6]]);
    add("wall-end-sweep", run(3, 60, () => [0, 8.5], { start: [0, -8], look: (t) => { if (t > 0 && t < 0.02) walkLook.yaw = wrap(Math.PI + 0.7); } }).frames);
    console.log("METRICS " + JSON.stringify(rows));
  });
});

describe("walk camera: pressing into a wall", () => {
  it("keeps the boom (a prediction inside the wall is ignored)", () => {
    // A wall 0.6 m ahead; the walker pushes into it (the velocity is what
    // the wall lets through: nothing), facing it.
    scene([[0, 2, 9, 0.5, 4]]);
    walkEnv.behind = false;
    const out = makeViewPose(),
      c: CamCtx = { feet: { x: 0, y: 0.18, z: 0.9 }, reach: 5, fov: 50, base: 0, snap: true, toggle: false, village: 0, sat: 0 };
    walkEnv.heading = 0;
    for (let i = 0; i < 120; i++) {
      // Sliding along it at 3 u/s while facing into it.
      walkEnv.vx = 3;
      walkEnv.vz = 0;
      walkEnv.heading = 0.3;
      c.feet.x += 3 / 60;
      stepWalkCam(out, c, 1 / 60);
      c.snap = false;
    }
    expect(cam.dist.value).toBeGreaterThan(4.5);
  });
});

describe("walk camera: boxed into a corner", () => {
  it("looks down from high over the head instead of sitting in the wall", () => {
    // Walls behind and to both sides, 1 m off, 2.5 m tall.
    scene([[0, -1.5, 3, 0.4, 2.5], [-1.4, 0, 0.4, 3, 2.5], [1.4, 0, 0.4, 3, 2.5]]);
    walkEnv.behind = false;
    const { frames } = run(2, 60, () => [0, 0]);
    const f = frames.at(-1)!;
    expect(walkEnv.hard(f.cam[0], f.cam[2], f.cam[1])).toBe(false);
    expect(f.el).toBeGreaterThan(0.6);
  });
});

describe("walk camera: strafing into a tight corner (Korea, near −10.6, 5.2)", () => {
  for (const fps of [60, 30])
    it(`${fps} Hz: the lens never enters a solid and never cuts`, () => {
      // Tall walls 1 m behind the camera side and 0.9 m to the left, a post between.
      scene([[-10.6, 6.6, 4, 0.4, 4], [-11.9, 5.2, 0.4, 4, 4]], [[-11.0, 5.95, 0.15, 0.15, 3]]);
      walkEnv.behind = false;
      const { frames, feet } = run(3, fps, (t) => (t < 0.25 ? [-3.2, 0] : t < 1.2 ? [0.6, 0.5] : [0, 0]), { start: [-10.6, 5.2], heading: Math.PI });
      expect(walkEnv.hard(feet.x, feet.z, 0.5)).toBe(false);
      for (const f of frames) expect(walkEnv.all(f.cam[0], f.cam[2], f.cam[1])).toBe(false);
      expect(cam.pops).toBe(0);
    });
});
