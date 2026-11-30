/**
 * One shot from strike to rest (PLAN_GOLF §4.4): pure, fixed step 1/240 s,
 * deterministic. Returns the path the scene plays back plus events, so the
 * camera knows the landing point before the ball gets there and every device
 * shows the identical shot.
 */
import { BALL_RADIUS, G, launchState, stepAir, windFactor, type AirState } from "./flight";
import { bounce, CUP_RADIUS, cupCaptures, surfaceFeel, type Impact } from "./ground";
import type { CourseTuning, Launch, Outcome, ShotEvent, ShotResult, Surface, Tree, Wall } from "./types";

export const STEP = 1 / 240;
export const SAMPLE_DT = 1 / 30;
const MAX_AIR = 20;
/** Watchdog: no roll runs longer than this; it settles where it is slowest. */
const MAX_ROLL = 12;
const REST_SPEED = 0.03;

export type TreeIndex = {
  readonly trees: readonly Tree[];
  /** Cell size (m) and per-cell tree index lists, keyed by `cellKey`. */
  readonly cell: number;
  readonly cells: ReadonlyMap<number, readonly number[]>;
  readonly top: number;
};
export const cellKey = (cx: number, cz: number) => (cx + 2048) * 4096 + (cz + 2048);

/** What the sim needs to know about the ground. */
export interface Field {
  readonly tuning: CourseTuning;
  height(x: number, z: number): number;
  /** dh/dx and dh/dz into `out`. */
  grad(x: number, z: number, out: { x: number; z: number }): void;
  surface(x: number, z: number): Surface;
  /** Water surface level at (x, z) when `surface` is water. */
  waterLevel(x: number, z: number): number;
  /** Highest terrain point (skip ground checks above it). */
  readonly maxHeight: number;
  readonly pin: { readonly x: number; readonly z: number } | null;
  readonly trees: TreeIndex | null;
  readonly walls: readonly Wall[];
}

const air: AirState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 0, ax: 1, ay: 0, az: 0 };
const imp: Impact = { vx: 0, vy: 0, vz: 0, w: 0 };
const grad = { x: 0, z: 0 };

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Segment (ax,az)-(bx,bz) crossing wall segment p-q: returns t on a→b or −1. */
function crossT(ax: number, az: number, bx: number, bz: number, px: number, pz: number, qx: number, qz: number) {
  const rx = bx - ax,
    rz = bz - az,
    sx = qx - px,
    sz = qz - pz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((px - ax) * sz - (pz - az) * sx) / den;
  const u = ((px - ax) * rz - (pz - az) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}

/** Reflects a horizontal velocity off the wall it crossed; returns true if
 * it hit (the ball was below the wall's top). */
function wallHit(
  f: Field,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  y: number,
  v: { x: number; z: number },
): boolean {
  for (const wall of f.walls) {
    for (let i = 0; i + 1 < wall.pts.length; i++) {
      const [px, pz] = wall.pts[i],
        [qx, qz] = wall.pts[i + 1];
      const t = crossT(ax, az, bx, bz, px, pz, qx, qz);
      if (t < 0) continue;
      const top = f.height(ax, az) + wall.h;
      if (y > top) continue;
      let nx = -(qz - pz),
        nz = qx - px;
      const l = len2(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const dot = v.x * nx + v.z * nz;
      v.x -= 1.55 * dot * nx;
      v.z -= 1.55 * dot * nz;
      return true;
    }
  }
  return false;
}
const hv = { x: 0, z: 0 };

const len2 = (x: number, z: number) => Math.sqrt(x * x + z * z);
const len3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const isHazard = (s: Surface) => s === "water" || s === "penalty";

/**
 * Simulates a shot from rest at (x, z) on `field`. Wind is the 10 m wind
 * vector (m/s, toward +x/+z).
 */
export function simulate(
  field: Field,
  x0: number,
  z0: number,
  launch: Launch,
  windX = 0,
  windZ = 0,
  opts: { dt?: number } = {},
): ShotResult {
  const DT = opts.dt ?? STEP;
  const feel = surfaceFeel(field.tuning);
  const samples: number[] = [];
  const events: ShotEvent[] = [];
  const y0 = field.height(x0, z0);
  let t = 0,
    nextSample = 0;
  let outcome: Outcome = "rest";
  let land: { x: number; y: number; z: number } | null = null;
  let landAngle = 0,
    apex = 0,
    hang = 0;
  let crossing: { x: number; z: number } | null = null;
  let lastSafeX = x0,
    lastSafeZ = z0;
  const pin = field.pin;
  const event = (kind: ShotEvent["kind"], x: number, y: number, z: number, surface: Surface) =>
    events.push({ t, kind, x, y, z, surface });
  const sample = (x: number, y: number, z: number) => {
    while (t >= nextSample - 1e-9) {
      samples.push(x, y, z);
      nextSample += SAMPLE_DT;
      const s = field.surface(x, z);
      if (!isHazard(s)) {
        lastSafeX = x;
        lastSafeZ = z;
      }
    }
  };

  // ------------------------------------------------------------- air
  let rolling = !!launch.roll;
  let ux = 0,
    uz = 0;
  let x = x0,
    y = y0,
    z = z0;
  let finalSurface: Surface = field.surface(x0, z0);
  let done = false;
  if (!rolling) {
    launchState(air, x0, y0 + 0.001, z0, launch.speed, launch.angle, launch.dir, launch.spin, launch.tilt);
    let bounces = 0;
    let canopy = -1;
    // Crowns already passed through: overlapping canopies used to trade the
    // ball back and forth every step, leaving it hanging in the trees.
    const brushed: number[] = [];
    while (t < MAX_AIR) {
      const px = air.x,
        pz = air.z;
      // Wind at the ball's height above the ground (ground sampled only
      // near it: above the highest terrain the factor is height-based).
      const above = air.y > field.maxHeight + 12 ? air.y - field.maxHeight : air.y - field.height(air.x, air.z);
      const wf = windFactor(above);
      stepAir(air, DT, windX * wf, windZ * wf);
      t += DT;
      if (air.y - y0 > apex) apex = air.y - y0;
      // Trees: trunks bounce, canopies slow and deflect (deterministic).
      const ti = field.trees;
      if (ti && air.y < ti.top) {
        const list = ti.cells.get(cellKey(Math.floor(air.x / ti.cell), Math.floor(air.z / ti.cell)));
        let inside = -1;
        if (list)
          for (const i of list) {
            const tr = ti.trees[i];
            const dx = air.x - tr.x,
              dz = air.z - tr.z;
            const hy = air.y - tr.y;
            if (hy < tr.trunkH && dx * dx + dz * dz < (tr.trunkR + BALL_RADIUS) ** 2) {
              const d = len2(dx, dz) || 1;
              const nx = dx / d,
                nz = dz / d;
              const dot = air.vx * nx + air.vz * nz;
              if (dot < 0) {
                air.vx -= 1.4 * dot * nx;
                air.vz -= 1.4 * dot * nz;
                air.vx *= 0.7;
                air.vz *= 0.7;
                air.vy *= 0.7;
                event("trunk", air.x, air.y, air.z, "rough");
              }
            }
            const cy = hy - tr.cy;
            const q = (dx * dx + dz * dz) / (tr.crx * tr.crx) + (cy * cy) / (tr.cry * tr.cry);
            if (q < 1) {
              inside = i;
              if (canopy !== i && !brushed.includes(i)) {
                brushed.push(i);
                const hsh = hash(Math.round(air.x * 7), Math.round(air.z * 7));
                const keep = 0.35 + 0.25 * hsh;
                const turn = (hsh - 0.5) * 0.9;
                const c = Math.cos(turn),
                  s = Math.sin(turn);
                const vx = air.vx * c - air.vz * s,
                  vz = air.vx * s + air.vz * c;
                air.vx = vx * keep;
                air.vz = vz * keep;
                air.vy = air.vy * keep - 1;
                air.w *= 0.5;
                event("tree", air.x, air.y, air.z, "rough");
              }
            }
          }
        canopy = inside;
      }
      // Walls.
      if (field.walls.length) {
        hv.x = air.vx;
        hv.z = air.vz;
        if (wallHit(field, px, pz, air.x, air.z, air.y, hv)) {
          air.vx = hv.x * 0.55;
          air.vz = hv.z * 0.55;
          air.x = px;
          air.z = pz;
          air.w *= 0.3;
          event("wall", px, air.y, pz, "rough");
        }
      }
      // Flagstick.
      if (pin) {
        const dx = air.x - pin.x,
          dz = air.z - pin.z;
        if (dx * dx + dz * dz < (0.03 + BALL_RADIUS) ** 2) {
          const hp = air.y - field.height(pin.x, pin.z);
          if (hp < 2.2) {
            const sp = len3(air.vx, air.vy, air.vz);
            if (sp < 8) {
              x = pin.x;
              z = pin.z;
              y = field.height(pin.x, pin.z) - 0.05;
              outcome = "holed";
              finalSurface = "cup";
              if (!land) {
                land = { x, y, z };
                hang = t;
              }
              event("stick", pin.x, air.y, pin.z, "cup");
              event("cup", x, y, z, "cup");
              sample(x, y, z);
              done = true;
              break;
            }
            air.vx *= -0.5;
            air.vz *= -0.5;
            event("stick", air.x, air.y, air.z, "green");
          }
        }
      }
      // maxHeight covers the hole's lattice; off it (rising ground past
      // the bounds) the ground must be read directly, or the ball falls
      // through a hillside and bounces under it until the air clock ends.
      if (air.y <= field.maxHeight + 0.5 || air.y <= field.height(air.x, air.z)) {
        const gh = field.height(air.x, air.z);
        if (air.y <= gh) {
          const surf = field.surface(air.x, air.z);
          air.y = gh;
          if (!land) {
            land = { x: air.x, y: gh, z: air.z };
            hang = t;
            landAngle = Math.atan2(-air.vy, len2(air.vx, air.vz));
          }
          if (surf === "water") {
            x = air.x;
            z = air.z;
            y = field.waterLevel(x, z);
            outcome = "water";
            finalSurface = surf;
            event("splash", x, y, z, surf);
            sample(x, y, z);
            done = true;
            break;
          }
          event(bounces === 0 ? "land" : "bounce", air.x, gh, air.z, surf);
          field.grad(air.x, air.z, grad);
          const nl = len3(grad.x, 1, grad.z);
          const nx = -grad.x / nl,
            ny = 1 / nl,
            nz = -grad.z / nl;
          imp.vx = air.vx;
          imp.vy = air.vy;
          imp.vz = air.vz;
          // Backspin component about the horizontal right axis of travel.
          const hl = len2(air.vx, air.vz) || 1;
          const rx = -air.vz / hl,
            rz = air.vx / hl;
          imp.w = air.w * (air.ax * rx + air.az * rz);
          const f = feel[surf];
          bounce(imp, nx, ny, nz, f, surf === "green" || surf === "fringe");
          if (surf === "rock") {
            // A hashed kick off rock.
            const turn = (hash(Math.round(air.x * 5), Math.round(air.z * 5)) - 0.5) * 1.2;
            const c = Math.cos(turn),
              s = Math.sin(turn);
            const vx = imp.vx * c - imp.vz * s;
            imp.vz = imp.vx * s + imp.vz * c;
            imp.vx = vx;
          }
          air.vx = imp.vx;
          air.vy = imp.vy;
          air.vz = imp.vz;
          // Spin after the bounce: pure backspin about the new right axis.
          const hl2 = len2(air.vx, air.vz) || 1;
          air.ax = -air.vz / hl2;
          air.ay = 0;
          air.az = air.vx / hl2;
          air.w = imp.w;
          bounces++;
          const vnOut = air.vx * nx + air.vy * ny + air.vz * nz;
          air.y = gh + 0.0005;
          if (vnOut < 0.45 || bounces > 14 || surf === "bunker") {
            rolling = true;
            ux = air.vx;
            uz = air.vz;
            x = air.x;
            y = gh;
            z = air.z;
            // Bunker: buried; the sand takes most of the speed.
            if (surf === "bunker") {
              ux *= 0.25;
              uz *= 0.25;
            }
            break;
          }
        }
      }
      sample(air.x, air.y, air.z);
    }
    if (!done && !rolling) {
      // Ran out of air time (should not happen): rest where it is.
      x = air.x;
      z = air.z;
      y = field.height(x, z);
      rolling = true;
    }
  } else {
    ux = Math.sin(launch.dir) * launch.speed;
    uz = -Math.cos(launch.dir) * launch.speed;
  }

  // ------------------------------------------------------------- roll
  if (!done) {
    const rollStart = t;
    let lipped = false;
    let minSpeed = Infinity,
      minX = x,
      minZ = z;
    // Watchdog: where the ball was a second ago; a ball that has gone
    // nowhere in a second (pinned against a wall on a slope, rocking on a
    // terrace edge) has come to rest.
    let checkT = rollStart + 1.5,
      checkX = x,
      checkZ = z;
    let surf: Surface = field.surface(x, z),
      sx = x,
      sz = z;
    y = field.height(x, z);
    while (true) {
      // The surface changes slowly: re-read it every few centimetres.
      if ((x - sx) * (x - sx) + (z - sz) * (z - sz) > 0.0036) {
        surf = field.surface(x, z);
        sx = x;
        sz = z;
      }
      if (surf === "water") {
        y = field.waterLevel(x, z);
        outcome = "water";
        finalSurface = surf;
        event("splash", x, y, z, surf);
        break;
      }
      const f = feel[surf];
      // Height here (y, from the step before) and two forward samples.
      const e = 0.1;
      grad.x = (field.height(x + e, z) - y) / e;
      grad.z = (field.height(x, z + e) - y) / e;
      const gn = 1 + grad.x * grad.x + grad.z * grad.z;
      const gx = (-G * grad.x) / gn,
        gz = (-G * grad.z) / gn;
      const speed = len2(ux, uz);
      const slope = len2(gx, gz);
      if (speed < REST_SPEED && slope <= f.roll) {
        finalSurface = surf;
        break;
      }
      if (t - rollStart > 1 && speed < minSpeed) {
        minSpeed = speed;
        minX = x;
        minZ = z;
      }
      if (t >= checkT) {
        if ((x - checkX) ** 2 + (z - checkZ) ** 2 < 0.01 && !(pin && (x - pin.x) ** 2 + (z - pin.z) ** 2 < 0.04)) {
          y = field.height(x, z);
          finalSurface = field.surface(x, z);
          break;
        }
        checkT = t + 1;
        checkX = x;
        checkZ = z;
      }
      if (t - rollStart > MAX_ROLL) {
        x = minX;
        z = minZ;
        y = field.height(x, z);
        finalSurface = field.surface(x, z);
        break;
      }
      let nux = ux + gx * DT,
        nuz = uz + gz * DT;
      const ns = len2(nux, nuz);
      const dec = f.roll * DT;
      if (ns <= dec) {
        nux = 0;
        nuz = 0;
      } else {
        nux -= (nux / ns) * dec;
        nuz -= (nuz / ns) * dec;
      }
      ux = nux;
      uz = nuz;
      const px = x,
        pz = z;
      x += ux * DT;
      z += uz * DT;
      t += DT;
      if (field.walls.length) {
        hv.x = ux;
        hv.z = uz;
        if (wallHit(field, px, pz, x, z, field.height(px, pz) + 0.05, hv)) {
          ux = hv.x * 0.55;
          uz = hv.z * 0.55;
          x = px;
          z = pz;
          event("wall", x, field.height(x, z), z, surf);
        }
      }
      y = field.height(x, z);
      // The cup.
      if (pin) {
        const dx = x - pin.x,
          dz = z - pin.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < CUP_RADIUS * CUP_RADIUS) {
          if (!lipped) {
            const sp = len2(ux, uz) || 1e-6;
            // Offset of the ball's line from the cup centre.
            const off = (dx * uz - dz * ux) / sp;
            if (cupCaptures(sp, Math.abs(off))) {
              x = pin.x;
              z = pin.z;
              y = field.height(x, z) - 0.06;
              outcome = "holed";
              finalSurface = "cup";
              event("cup", x, y, z, "cup");
              break;
            }
            lipped = true;
            const turn = Math.sign(off || 1) * (0.25 + 0.65 * Math.min(1, Math.abs(off) / CUP_RADIUS));
            const c = Math.cos(turn),
              s = Math.sin(turn);
            const vx = (ux * c - uz * s) * 0.8;
            uz = (ux * s + uz * c) * 0.8;
            ux = vx;
            event("lip", x, y, z, "green");
          }
        } else if (lipped && d2 > (CUP_RADIUS * 1.6) ** 2) lipped = false;
      }
      sample(x, y, z);
    }
    if (outcome === "rest") {
      if (finalSurface === "ob") outcome = "ob";
      else if (finalSurface === "penalty") outcome = "penalty";
    }
    if (outcome !== "holed") event("rest", x, y, z, finalSurface);
  }
  if (outcome === "water" || outcome === "penalty") crossing = { x: lastSafeX, z: lastSafeZ };
  t = Math.max(t, nextSample);
  samples.push(x, y, z);
  const landPt = land ?? { x, y, z };
  return {
    path: Float32Array.from(samples),
    events,
    rest: { x, y, z },
    surface: finalSurface,
    outcome,
    land: landPt,
    carry: len2(landPt.x - x0, landPt.z - z0),
    total: len2(x - x0, z - z0),
    apex,
    landAngle,
    crossing,
    duration: (samples.length / 3 - 1) * SAMPLE_DT,
    hang,
  };
}
