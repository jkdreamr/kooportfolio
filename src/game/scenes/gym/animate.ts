import * as THREE from "three";
import type { GymStation } from "../../core/gymStations";
import type { Exercise } from "./exercises";
import { placeAlong, placeAt, placeSpan, restMatrix, type Part } from "./equipment";

/**
 * The implements during a set: glued to the avatar's hands and feet (read
 * back from the drawn pose, so they never float), the machines' levers,
 * cables and weight stacks following. `write(part, matrix)` is the view's.
 */
export type Live = {
  station: GymStation;
  ex: Exercise;
  t: number;
  ph: number;
  dt: number;
  gripL: THREE.Vector3;
  gripR: THREE.Vector3;
  elbowL: THREE.Vector3;
  elbowR: THREE.Vector3;
  shoulders: THREE.Vector3;
  ankleL: THREE.Vector3;
  ankleR: THREE.Vector3;
  kneeL: THREE.Vector3;
  kneeR: THREE.Vector3;
  root: THREE.Vector3;
  axis: "x" | "z";
};
type Write = (part: Part, m: THREE.Matrix4) => void;

const m = new THREE.Matrix4(),
  a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  c = new THREE.Vector3(),
  e = new THREE.Vector3(),
  side = new THREE.Vector3(),
  q = new THREE.Quaternion();
const run = { belt: 0, step: 0 };

/** Station-local point (metres) → world. */
function sw(s: GymStation, x: number, y: number, z: number, out: THREE.Vector3) {
  const co = Math.cos(s.heading),
    si = Math.sin(s.heading);
  return out.set(s.x + x * co + z * si, y, s.z - x * si + z * co);
}
function rest(parts: Record<string, Part>, write: Write) {
  for (const p of Object.values(parts)) write(p, restMatrix(p, m));
}
/** A bar between the hands: plates 0.6 out either side. */
function barbell(parts: Record<string, Part>, L: Live, write: Write, name = "bar", len = 1.45) {
  a.addVectors(L.gripL, L.gripR).multiplyScalar(0.5);
  b.subVectors(L.gripL, L.gripR).normalize();
  write(parts[name], placeAlong(parts[name], a, b, m));
  for (const s of [1, -1]) {
    const plate = parts[`${name}${s > 0 ? "L" : "R"}`];
    if (plate) write(plate, placeAlong(plate, c.copy(a).addScaledVector(b, s * (len / 2 - 0.13)), b, m));
  }
}
/** A dumbbell in a hand: across the palm (`x`) or along it (`z`). */
function dumbbell(parts: Record<string, Part>, name: string, grip: THREE.Vector3, elbow: THREE.Vector3, L: Live, write: Write, axisOverride?: THREE.Vector3) {
  const handle = parts[name];
  if (!handle) return;
  side.set(Math.cos(L.station.heading + (L.ex.turn ?? 0)), 0, -Math.sin(L.station.heading + (L.ex.turn ?? 0)));
  if (axisOverride) b.copy(axisOverride);
  else if (L.axis === "x") b.copy(side);
  else {
    e.subVectors(grip, elbow).normalize();
    b.crossVectors(side, e);
    if (b.lengthSq() < 1e-4) b.set(0, 0, 1);
    b.normalize();
  }
  write(handle, placeAlong(handle, grip, b, m));
  for (const s of [1, -1]) {
    const head = parts[`${name}${s > 0 ? "a" : "b"}`];
    write(head, placeAlong(head, c.copy(grip).addScaledVector(b, s * 0.075), b, m));
  }
}
const mid = (L: Live, out: THREE.Vector3) => out.addVectors(L.gripL, L.gripR).multiplyScalar(0.5);
function stackUp(parts: Record<string, Part>, t: number, write: Write, lift = 0.14) {
  const p = parts.stack;
  if (!p) return;
  write(p, placeAt(p, a.set(p.rest.p[0], p.rest.p[1] + lift * t, p.rest.p[2]), m));
}
/** Levers from a pivot (station-local) to each hand. */
function levers(parts: Record<string, Part>, L: Live, write: Write, px: number, py: number, pz: number, up = 0) {
  for (const s of [1, -1] as const) {
    const n = s > 0 ? "L" : "R",
      grip = s > 0 ? L.gripL : L.gripR;
    sw(L.station, s * px, py, pz, a);
    b.copy(grip).y += up;
    write(parts[`lever${n}`], placeSpan(parts[`lever${n}`], a, b, m));
  }
}

export function animate(parts: Record<string, Part>, L: Live, write: Write) {
  rest(parts, write);
  const s = L.station,
    id = L.ex.id,
    hold = L.ex.hold;
  switch (s.id) {
    case "flatbench":
    case "incline":
    case "dumbbells":
      if (hold === "bar") barbell(parts, L, write);
      else if (hold === "db") {
        dumbbell(parts, "dbL", L.gripL, L.elbowL, L, write);
        dumbbell(parts, "dbR", L.gripR, L.elbowR, L, write);
      } else if (hold === "db1") {
        // One dumbbell held upright by its top head.
        mid(L, c);
        e.subVectors(c, L.shoulders).normalize();
        dumbbell(parts, "dbL", a.copy(c).addScaledVector(e, -0.06), L.elbowL, L, write, e);
      }
      break;
    case "rack":
    case "platform":
    case "hipthrust":
      if (hold === "bar") barbell(parts, L, write);
      break;
    case "chestpress":
      for (const sd of [1, -1] as const) {
        const h = parts[sd > 0 ? "handleL" : "handleR"];
        write(h, placeAt(h, sd > 0 ? L.gripL : L.gripR, m));
      }
      levers(parts, L, write, 0.28, 1.25, -0.28, 0.07);
      stackUp(parts, L.t, write);
      break;
    case "pecdeck":
      for (const sd of [1, -1] as const) {
        const h = parts[sd > 0 ? "handleL" : "handleR"];
        write(h, placeAt(h, sd > 0 ? L.gripL : L.gripR, m));
      }
      levers(parts, L, write, 0.12, 1.38, -0.05, 0.11);
      stackUp(parts, L.t, write);
      break;
    case "shoulderpress":
      for (const sd of [1, -1] as const) {
        const h = parts[sd > 0 ? "handleL" : "handleR"];
        write(h, placeAt(h, sd > 0 ? L.gripL : L.gripR, m));
      }
      levers(parts, L, write, 0.26, 1.28, -0.42);
      stackUp(parts, L.t, write);
      break;
    case "latpull": {
      mid(L, c);
      b.subVectors(L.gripL, L.gripR).normalize();
      write(parts.bar, placeAlong(parts.bar, c, b, m));
      write(parts.cable, placeSpan(parts.cable, c, sw(s, 0, 1.87, -0.02, a), m));
      stackUp(parts, L.t, write, 0.2);
      break;
    }
    case "cablerow":
      mid(L, c);
      write(parts.handle, placeAt(parts.handle, c, m));
      write(parts.cable, placeSpan(parts.cable, c, sw(s, 0, 0.35, 0.96, a), m));
      stackUp(parts, L.t, write, 0.2);
      break;
    case "tower": {
      if (id === "crossover") {
        for (const sd of [1, -1] as const) {
          const grip = sd > 0 ? L.gripL : L.gripR,
            h = parts[sd > 0 ? "handle" : "handle2"],
            cable = parts[sd > 0 ? "cable" : "cable2"];
          // The avatar faces away from the frame: its left is the frame's right.
          sw(s, -sd * 0.7, 1.75, 0.42, a);
          write(h, placeAt(h, grip, m));
          write(cable, placeSpan(cable, a, grip, m));
        }
      } else {
        const y = id === "face-pull" ? 1.22 : id === "cable-curl" ? 0.3 : 1.82;
        sw(s, 0, y, 0.5, a);
        const car = parts.carriage;
        write(car, placeAt(car, b.set(a.x, y, a.z), m));
        mid(L, c);
        e.subVectors(L.gripL, L.gripR).normalize();
        write(parts.handle, placeAlong(parts.handle, c, e, m, 0.24));
        write(parts.cable, placeSpan(parts.cable, a, c, m));
      }
      stackUp(parts, L.t, write);
      break;
    }
    case "legext":
    case "legcurl": {
      // The roller rides on the shins: in front of them, or behind for a curl.
      a.addVectors(L.ankleL, L.ankleR).multiplyScalar(0.5);
      b.addVectors(L.kneeL, L.kneeR).multiplyScalar(0.5);
      e.subVectors(a, b).normalize();
      side.set(Math.cos(s.heading), 0, -Math.sin(s.heading));
      c.crossVectors(e, side).normalize();
      if (s.id === "legcurl") c.negate();
      a.addScaledVector(c, 0.07).addScaledVector(e, 0.02);
      write(parts.roller, placeAt(parts.roller, a, m));
      // The lever turns about the knee, beside the leg.
      b.addScaledVector(side, 0.21);
      write(parts.lever, placeSpan(parts.lever, b, c.copy(a).addScaledVector(side, 0.21), m));
      stackUp(parts, L.t, write, 0.12);
      break;
    }
    case "legpress": {
      a.addVectors(L.ankleL, L.ankleR).multiplyScalar(0.5);
      sw(s, 0, 0, 0, b);
      // Along the 40 degree rail, the plate just past the soles.
      c.set(0, 0.64, 0.77);
      e.set(c.z * Math.sin(s.heading), c.y, c.z * Math.cos(s.heading));
      a.addScaledVector(e, 0.05);
      write(parts.sled, placeAt(parts.sled, a, m));
      write(parts.carriage, placeAt(parts.carriage, a.addScaledVector(e, 0.03).setY(a.y - 0.05), m));
      break;
    }
    case "kettlebells": {
      mid(L, c);
      if (id === "kb-swing") e.subVectors(c, L.shoulders).normalize();
      else e.set(0, -1, 0);
      write(parts.kbHandle, placeAt(parts.kbHandle, c, m));
      write(parts.kb, placeAt(parts.kb, a.copy(c).addScaledVector(e, 0.085), m));
      break;
    }
    case "ropes": {
      const anchor = sw(s, 0, 0.36, 2.47, e);
      for (const sd of [1, -1] as const) {
        const grip = sd > 0 ? L.gripL : L.gripR;
        const wave = (u: number, out: THREE.Vector3) => {
          out.lerpVectors(grip, anchor, u);
          out.y += 0.14 * Math.sin(2 * Math.PI * (2 * L.ph - 1.6 * u) + (sd > 0 ? 0 : Math.PI)) * 4 * u * (1 - u);
          return out;
        };
        for (let i = 0; i < 6; i++) {
          const part = parts[`rope${sd > 0 ? "L" : "R"}${i}`];
          write(part, placeSpan(part, wave(i / 6, a), wave((i + 1) / 6, b), m));
        }
      }
      break;
    }
    case "turf":
      if (id === "jump-rope") {
        b.subVectors(L.gripR, L.gripL);
        const len = b.length();
        b.normalize();
        q.setFromAxisAngle(b, L.ph * 2 * Math.PI);
        const point = (u: number, out: THREE.Vector3) => {
          out.lerpVectors(L.gripL, L.gripR, u);
          e.set(0, -1, 0).applyQuaternion(q);
          return out.addScaledVector(e, 0.55 * Math.sin(Math.PI * u) + 0.05 * len);
        };
        for (let i = 0; i < 8; i++) write(parts[`jr${i}`], placeSpan(parts[`jr${i}`], point(i / 8, a), point((i + 1) / 8, c), m));
      }
      break;
    case "bag": {
      const tilt = 0.13 * L.t;
      const top = sw(s, 0, 1.45, 0.52, a);
      sw(s, 0, 0, Math.sin(tilt) * 0.4, b).sub(sw(s, 0, 0, 0, c));
      write(parts.bag, placeAt(parts.bag, c.set(top.x + b.x, top.y - 0.4 * Math.cos(tilt), top.z + b.z), m, 0, -tilt));
      write(parts.chain, placeSpan(parts.chain, sw(s, 0, 1.89, 0.52, b), top, m));
      break;
    }
    case "treadmill": {
      run.belt = (run.belt + L.dt * 2.2 * Math.min(1, L.t * 4 + (L.ph > 0 ? 1 : 0))) % 0.4;
      for (let i = 0; i < 3; i++) {
        const p = parts[`belt${i}`];
        write(p, placeAt(p, sw(s, 0, 0.277, 0.6 - ((i * 0.4 + run.belt) % 1.2), a), m));
      }
      break;
    }
    case "bike":
      for (const sd of [1, -1] as const) {
        const ang = L.ph * 2 * Math.PI + (sd > 0 ? 0 : Math.PI);
        const axle = sw(s, sd * 0.08, 0.36, 0.12, a);
        const pedal = sw(s, sd * 0.08, 0.36 + 0.1 * Math.sin(ang), 0.12 + 0.1 * Math.cos(ang), b);
        const n = sd > 0 ? "L" : "R";
        write(parts[`crank${n}`], placeSpan(parts[`crank${n}`], axle, pedal, m));
        write(parts[`pedal${n}`], placeAt(parts[`pedal${n}`], sw(s, sd * 0.11, 0.36 + 0.1 * Math.sin(ang), 0.12 + 0.1 * Math.cos(ang), c), m));
      }
      break;
    case "erg": {
      write(parts.seat, placeAt(parts.seat, a.set(L.root.x, 0.315, L.root.z), m));
      mid(L, c);
      e.subVectors(L.gripL, L.gripR).normalize();
      write(parts.handle, placeAlong(parts.handle, c, e, m));
      write(parts.chain, placeSpan(parts.chain, sw(s, 0, 0.5, 0.85, b), c, m));
      break;
    }
    case "climber": {
      run.step = (L.ph * 2) % 1;
      for (let i = 0; i < 3; i++) {
        const u = (i + 1 - run.step) / 3;
        const p = parts[`step${i}`];
        write(p, placeAt(p, sw(s, 0, 0.12 + u * 0.3, 0.02 + u * 0.24, a), m));
      }
      break;
    }
    case "matb":
      if (hold === "ball") {
        mid(L, c);
        write(parts.ball, placeAt(parts.ball, c, m));
      }
      break;
  }
}
