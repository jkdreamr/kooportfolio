import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { flightState, newFlightState, type FlightState } from "../core/flight";
import { DAYLIGHT_KEYS } from "../core/daylight";
import { daylightClock } from "../core/timeOfDay";
import { cue } from "../core/audio/cues";
import { useSoundLoop } from "../scenes/useSoundLoop";
import { exposeQa } from "../../stage/qa";
import { cloudGeometry, cloudLikeMaterial } from "./env/Clouds";
import { Box, Cylinder } from "./Models";
import { EngineCore, GearLeg, JET, JetBody } from "./TravelVehicles";

/**
 * The flying jet (lazy: only a plane trip loads it). The journey writes its
 * stage and ride progress into a `JetSignal`; the jet turns that into a
 * flight state once a frame and animates its gear, flaps, spoilers, fans and
 * reverser sleeves, its lights, the vapour behind it and the engine sound.
 */
export type JetSignal = {
  stage: "approach" | "board" | "ride" | "leave" | "cancel" | "done";
  /** Ride progress 0–1. */
  p: number;
  /** Boarding progress 0–1 (the flaps go out while passengers board). */
  board: number;
  veil: number;
  reduced: boolean;
};

type Hook = (dt: number, camera: THREE.Camera) => void;
type Sim = { flight: FlightState; flaps: number; fan: number; hooks: Hook[] };
const sims = new WeakMap<JetSignal, Sim>();
const qa = { flight: null as FlightState | null };
exposeQa({ jet: qa });

function simFor(signal: JetSignal) {
  let sim = sims.get(signal);
  if (!sim) sims.set(signal, (sim = { flight: newFlightState(), flaps: 0, fan: 0, hooks: [] }));
  return sim;
}

/** Runs one frame of the jet, from the end of the journey's own frame (so
 * the vehicle and camera already stand where this frame draws them). */
export function stepJet(signal: JetSignal, camera: THREE.Camera, dt: number) {
  const sim = simFor(signal);
  {
    const f = flightState(signal.stage === "leave" || signal.stage === "done" ? 1 : signal.p, sim.flight);
    if (signal.stage !== "ride") f.touchdown = false;
    if (signal.stage === "approach" || signal.stage === "board") {
      f.throttle = 0.12 * signal.board;
      f.speed = 0;
    } else if (signal.stage !== "ride") f.throttle = 0;
    // Flaps run out while boarding, follow the gear, and come in after landing.
    sim.flaps =
      signal.stage === "board"
        ? signal.board
        : signal.stage === "ride"
          ? f.gear * Math.min(1, Math.max(0, (0.99 - f.s) / 0.015))
          : signal.stage === "approach"
            ? 0
            : sim.flaps;
    qa.flight = f;
  }
  for (const hook of sim.hooks) hook(dt, camera);
}

/** Registers a component's per-frame work with the jet's step. */
function useJetFrame(signal: RefObject<JetSignal>, hook: Hook) {
  const latest = useRef(hook);
  useLayoutEffect(() => {
    latest.current = hook;
  });
  useEffect(() => {
    const sim = simFor(signal.current);
    const run: Hook = (dt, camera) => latest.current(dt, camera);
    sim.hooks.push(run);
    return () => {
      sim.hooks.splice(sim.hooks.indexOf(run), 1);
    };
  }, [signal]);
}

const pivot = (p: readonly number[]): [number, number, number] => [p[0], p[1], p[2]];

/** The jet with moving parts. Rests exactly like `PassengerJet`. */
export function FlyingJet({ signal }: { signal: RefObject<JetSignal> }) {
  const gear = useRef<(THREE.Group | null)[]>([]);
  const spoilers = useRef<(THREE.Group | null)[]>([]);
  const flaps = useRef<(THREE.Group | null)[]>([]);
  const sleeves = useRef<(THREE.Group | null)[]>([]);
  const fans = useRef<(THREE.Group | null)[]>([]);
  const [sounding, setSounding] = useState(true);
  const jetLoop = useSoundLoop(sounding ? "jet" : null);
  useJetFrame(signal, (delta) => {
    const s = signal.current;
    const sim = simFor(s);
    const f = sim.flight;
    const up = 1 - f.gear;
    gear.current.forEach((leg, i) => {
      if (!leg) return;
      leg.visible = f.gear > 0.02;
      // Nose leg folds forward, mains fold inward under the wing roots.
      if (i === 0) leg.rotation.x = (-Math.PI / 2) * up;
      else leg.rotation.z = (i === 1 ? 1 : -1) * (Math.PI / 2) * up;
    });
    for (const g of spoilers.current) if (g) g.rotation.x = 0.87 * f.spoilers;
    flaps.current.forEach((g) => {
      if (!g) return;
      g.rotation.x = -0.44 * sim.flaps;
      g.position.z = -0.5 - 0.3 * sim.flaps;
    });
    for (const m of sleeves.current) if (m) m.position.z = -0.45 - 0.28 * f.reverse;
    sim.fan += delta * (1.5 + 38 * f.throttle);
    for (const g of fans.current) if (g) g.rotation.z = sim.fan;
    const stage = s.stage;
    if ((stage === "leave" || stage === "cancel" || stage === "done") && sounding) {
      jetLoop.current?.stop(1.2);
      setSounding(false);
    } else jetLoop.current?.set(f.throttle);
  });
  const { wing, engineX, engineY, nose, main } = JET;
  return (
    <group>
      <JetBody />
      <group position={pivot(wing.p)} rotation={[0, wing.yaw, 0]}>
        <Box s={[...wing.s]} c="#d6d4c5" />
        {[-1, 1].flatMap((side, k) => [
          <group key={`sp${side}`} ref={(g) => void (spoilers.current[k] = g)} position={[side * 2.3, 0.06, 0.05]}>
            <Box p={[0, 0, -0.3]} s={[1.5, 0.04, 0.6]} c="#d6d4c5" sharp />
          </group>,
          <group key={`fl${side}`} ref={(g) => void (flaps.current[k] = g)} position={[side * 2.2, -0.03, -0.5]}>
            <Box p={[0, 0, -0.15]} s={[2.6, 0.05, 0.3]} c="#d6d4c5" sharp />
          </group>,
        ])}
      </group>
      <group ref={(g) => void (gear.current[0] = g)} position={pivot(nose)}>
        <GearLeg length={0.54} width={0.18} />
      </group>
      {[-1, 1].map((side, k) => (
        <group key={side}>
          <Cylinder p={[side * engineX, engineY, 0.35]} s={[0.36, 1, 0.36]} r={[Math.PI / 2, 0, 0]} c="#657d7b" />
          <group ref={(g) => void (sleeves.current[k] = g)} position={[side * engineX, engineY, -0.45]}>
            <Cylinder s={[0.36, 0.6, 0.36]} r={[Math.PI / 2, 0, 0]} c="#657d7b" />
          </group>
          <EngineCore x={side * engineX} />
          <group ref={(g) => void (fans.current[k] = g)} position={[side * engineX, engineY, 0.875]}>
            <Box s={[0.58, 0.07, 0.02]} c="#d6d4c5" sharp />
          </group>
          <group ref={(g) => void (gear.current[k + 1] = g)} position={[side * main[0], main[1], main[2]]}>
            <GearLeg length={0.92} width={0.3} />
          </group>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------- effects */

const GLOWS = 16;
const PUFFS = 96;
// Particle pools: [first slot, size].
const HAZE = [0, 16] as const,
  TRAIL = [16, 40] as const,
  WING = [56, 14] as const,
  TYRE = [70, 14] as const,
  REVERSE = [84, 12] as const;

let dot: THREE.CanvasTexture | null = null;
/** A soft white dot whose alpha falls to exactly 0 at the quad's edge. */
function dotTexture() {
  if (dot) return dot;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  r.addColorStop(0, "#fff");
  r.addColorStop(0.35, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dot = new THREE.CanvasTexture(canvas);
  dot.colorSpace = THREE.SRGBColorSpace;
  dot.name = "jet-dot";
  return dot;
}

/** The clouds' material (same program) with the dot, blended additively
 * by its alpha (src·α + dst): the instance colour is the strength, so a
 * particle fades by its colour, and the quad's edge adds exactly nothing. */
function effectMaterial() {
  const m = cloudLikeMaterial();
  m.map = dotTexture();
  m.opacity = 1;
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneFactor;
  return m;
}

/** Night 0–1 at an hour, from the daylight keys (no allocation). */
function nightAt(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < DAYLIGHT_KEYS.length; i++) {
    const a = DAYLIGHT_KEYS[i - 1],
      b = DAYLIGHT_KEYS[i];
    if (h < b.hour) {
      const t = (h - a.hour) / (b.hour - a.hour);
      return a.night + (b.night - a.night) * t * t * (3 - 2 * t);
    }
  }
  return DAYLIGHT_KEYS[DAYLIGHT_KEYS.length - 1].night;
}

const v = new THREE.Vector3(),
  fwd = new THREE.Vector3(),
  side = new THREE.Vector3(),
  camRight = new THREE.Vector3(),
  camUp = new THREE.Vector3(),
  spin = new THREE.Quaternion(),
  zAxis = new THREE.Vector3(0, 0, 1),
  o = new THREE.Object3D(),
  tint = new THREE.Color(),
  ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// Wingtip and wing-root points in the jet's frame (the wing is yawed).
const wingPoint = (x: number, z: number, out: THREE.Vector3) => {
  const c = Math.cos(JET.wing.yaw),
    s = Math.sin(JET.wing.yaw);
  return out.set(JET.wing.p[0] + x * c + z * s, JET.wing.p[1], JET.wing.p[2] - x * s + z * c);
};
const LEFT_TIP = wingPoint(4.3, 0, new THREE.Vector3()),
  RIGHT_TIP = wingPoint(-4.3, 0, new THREE.Vector3()),
  LEFT_ROOT = wingPoint(1.2, 0.82, new THREE.Vector3()),
  RIGHT_ROOT = wingPoint(-1.2, 0.82, new THREE.Vector3());

/** Particle store: world position, velocity, age, life, size, growth,
 * stretch along its direction, colour, and that direction. */
class Puffs {
  pos = new Float32Array(PUFFS * 3);
  vel = new Float32Array(PUFFS * 3);
  dir = new Float32Array(PUFFS * 3);
  col = new Float32Array(PUFFS * 3);
  age = new Float32Array(PUFFS).fill(1);
  life = new Float32Array(PUFFS).fill(1);
  size = new Float32Array(PUFFS);
  grow = new Float32Array(PUFFS);
  stretch = new Float32Array(PUFFS);
  next = new Int32Array(5);
  carry = new Float32Array(5);
  clear() {
    this.age.fill(1);
    this.life.fill(1);
  }
  emit(pool: number, [first, n]: readonly [number, number], at: THREE.Vector3, vx: number, vy: number, vz: number, life: number, size: number, grow: number, stretch: number, r: number, g: number, b: number) {
    const i = first + (this.next[pool]++ % n),
      k = i * 3;
    this.pos[k] = at.x;
    this.pos[k + 1] = at.y;
    this.pos[k + 2] = at.z;
    this.vel[k] = vx;
    this.vel[k + 1] = vy;
    this.vel[k + 2] = vz;
    this.dir[k] = fwd.x;
    this.dir[k + 1] = fwd.y;
    this.dir[k + 2] = fwd.z;
    this.col[k] = r;
    this.col[k + 1] = g;
    this.col[k + 2] = b;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.grow[i] = grow;
    this.stretch[i] = stretch;
  }
  /** How many to emit this frame at `rate` per second (fractional carry). */
  due(pool: number, rate: number, dt: number) {
    const n = this.carry[pool] + rate * dt;
    const whole = Math.floor(n);
    this.carry[pool] = n - whole;
    return whole;
  }
}

const lit = {
  n: 0,
  mesh: null as THREE.InstancedMesh | null,
  matrix: null as THREE.Matrix4 | null,
  camera: null as THREE.Camera | null,
};
/** Places one light (a point in the jet's frame) as the next glow slot. */
function light(local: THREE.Vector3 | null, x: number, y: number, z: number, hex: number, k: number, size: number) {
  const g = lit.mesh!;
  if (k <= 0.01 || lit.n >= GLOWS) return;
  (local ? v.copy(local) : v.set(x, y, z)).applyMatrix4(lit.matrix!);
  o.position.copy(v);
  o.quaternion.copy(lit.camera!.quaternion);
  o.scale.set(size, size * 2, 1);
  o.updateMatrix();
  g.setMatrixAt(lit.n, o.matrix);
  g.setColorAt(lit.n, tint.setHex(hex).multiplyScalar(k));
  lit.n++;
}
const ENGINES = [JET.engineX, -JET.engineX] as const;
const MAINS = [JET.main[0], -JET.main[0]] as const;

const rand = (() => {
  let seed = 7;
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
})();

/** Navigation lights, beacons, strobes, landing lights and the faint core
 * glow, plus exhaust haze, contrails, wing vapour, tyre smoke and reverse
 * haze. Two instanced draws sharing the cloud wisps' program. */
export function JetEffects({
  signal,
  vehicle,
}: {
  signal: RefObject<JetSignal>;
  vehicle: RefObject<THREE.Group | null>;
}) {
  const glow = useRef<THREE.InstancedMesh>(null),
    vapour = useRef<THREE.InstancedMesh>(null);
  const glowMaterial = useMemo(effectMaterial, []);
  const vapourMaterial = useMemo(effectMaterial, []);
  useEffect(
    () => () => {
      glowMaterial.dispose();
      vapourMaterial.dispose();
    },
    [glowMaterial, vapourMaterial],
  );
  const [puffs] = useState(() => new Puffs());
  const clock = useRef({ t: 0, bump: 1 });
  useLayoutEffect(() => {
    for (const m of [glow.current, vapour.current]) {
      if (!m) continue;
      for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, tint.setRGB(0, 0, 0));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }, []);
  useJetFrame(signal, (dt, camera) => {
    const s = signal.current,
      jet = vehicle.current,
      g = glow.current,
      m = vapour.current;
    if (!jet || !g || !m) return;
    const c = clock.current;
    c.t += dt;
    const f = simFor(s).flight;
    const live = jet.visible && s.stage !== "done";
    if (!live || s.stage === "cancel") puffs.clear();
    if (!live) {
      g.count = 0;
      m.count = 0;
      return;
    }
    jet.updateMatrix();
    const mat = jet.matrix;
    fwd.set(0, 0, 1).transformDirection(mat);
    side.set(1, 0, 0).transformDirection(mat);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const flying = s.stage === "ride";
    // --- lights ---
    lit.n = 0;
    lit.mesh = g;
    lit.matrix = mat;
    lit.camera = camera;
    const t = c.t;
    const night = nightAt(daylightClock.hour);
    const lamp = 0.55 + 0.45 * night;
    light(LEFT_TIP, 0, 0, 0, 0xff3a2e, lamp, 0.55);
    light(RIGHT_TIP, 0, 0, 0, 0x37ff6a, lamp, 0.55);
    light(null, 0, 0.12, -4.05, 0xffffff, lamp * 0.8, 0.45);
    const beacon = t % 1 < 0.12 ? lamp : 0;
    light(null, 0, 0.7, -0.4, 0xff2a1a, beacon, 0.6);
    light(null, 0, -0.7, -0.4, 0xff2a1a, beacon, 0.6);
    const ph = t % 1.2;
    const strobe = ph < 0.05 || (ph > 0.12 && ph < 0.17) ? 1 : 0;
    if (flying) {
      light(LEFT_TIP, 0, 0, 0, 0xffffff, strobe, 1.1);
      light(RIGHT_TIP, 0, 0, 0, 0xffffff, strobe, 1.1);
    }
    const landing = flying && f.gear > 0.5 ? 0.3 + 0.6 * night : 0;
    light(LEFT_ROOT, 0, 0, 0, 0xfff4dc, landing, 0.7);
    light(RIGHT_ROOT, 0, 0, 0, 0xfff4dc, landing, 0.7);
    const core = f.throttle * night * 0.8;
    light(null, JET.engineX, JET.engineY, -0.99, 0xff9a4a, core, 0.3);
    light(null, -JET.engineX, JET.engineY, -0.99, 0xff9a4a, core, 0.3);
    g.count = lit.n;
    g.instanceMatrix.needsUpdate = true;
    if (g.instanceColor) g.instanceColor.needsUpdate = true;
    // --- vapour: emit in world space, then only age, grow and drift ---
    if (flying) {
      const calm = s.reduced;
      const haze = puffs.due(0, 16 * f.throttle, dt),
        trail = f.contrail > 0 ? puffs.due(1, 12, dt) : 0,
        reverse = f.reverse > 0.3 ? puffs.due(4, 10, dt) : 0;
      const white = 0.5 * f.contrail * (1 - 0.6 * s.veil);
      for (const x of ENGINES) {
        // Hot air: faint warm haze stretched along the flight path.
        for (let i = 0; i < haze; i++) {
          v.set(x, JET.engineY, -1.05 - rand() * 0.3).applyMatrix4(mat);
          puffs.emit(0, HAZE, v, -fwd.x * 3, 0.3, -fwd.z * 3, 0.5, 0.45 + 0.25 * f.throttle, 1.5, 3, 0.09, 0.085, 0.075);
        }
        for (let i = 0; i < trail; i++) {
          v.set(x, JET.engineY, -3).applyMatrix4(mat);
          puffs.emit(1, TRAIL, v, 0, 0.2, 0, 1.6, 0.5, 3, 3, white, white, white);
        }
        // Reverse thrust throws the haze forward and out of the sleeves.
        for (let i = 0; i < reverse; i++) {
          v.set(x, JET.engineY, -0.3).applyMatrix4(mat);
          const out = Math.sign(x) * (1.5 + rand());
          puffs.emit(4, REVERSE, v, fwd.x * 7 + side.x * out, 0.6, fwd.z * 7 + side.z * out, 0.6, 0.5, 2, 1.5, 0.14, 0.13, 0.12);
        }
      }
      if (!calm && f.vapour > 0.5)
        for (let i = puffs.due(2, 40, dt); i > 0; i--) {
          const tip = i % 3 === 0;
          const sx = rand() < 0.5 ? 1 : -1;
          if (tip) v.copy(sx > 0 ? LEFT_TIP : RIGHT_TIP);
          else wingPoint(sx * (1 + rand() * 2.6), -0.1 - rand() * 0.4, v).y += 0.25;
          v.applyMatrix4(mat);
          const k = tip ? 0.22 : 0.3;
          puffs.emit(2, WING, v, 0, 0, 0, 0.35, tip ? 0.25 : 0.5, tip ? 0 : 0.8, tip ? 7 : 1.5, k, k, k);
        }
      if (f.touchdown) {
        cue("land");
        if (!calm) {
          c.bump = 0;
          for (const x of MAINS)
            for (let i = 0; i < 6; i++) {
              v.set(x, -1.15, JET.main[2]).applyMatrix4(mat);
              const back = 2 + rand() * 2;
              puffs.emit(3, TYRE, v, -fwd.x * back + rand() - 0.5, 0.8 + rand() * 0.8, -fwd.z * back + rand() - 0.5, 0.9, 0.45, 3, 1.3, 0.3, 0.31, 0.34);
            }
        }
      }
    }
    // A small bump on the chase camera as the mains touch.
    if (c.bump < 0.25 && !s.reduced) {
      camera.position.y -= 0.04 * Math.sin((Math.PI * c.bump) / 0.25);
      c.bump += dt;
    }
    let alive = 0;
    const { pos, vel, dir, col, age, life, size, grow, stretch } = puffs;
    for (let i = 0; i < PUFFS; i++) {
      if (age[i] >= life[i]) {
        m.setMatrixAt(i, ZERO);
        continue;
      }
      alive++;
      age[i] += dt;
      const k = i * 3;
      const u = Math.min(1, age[i] / life[i]);
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      const drag = Math.exp(-dt * 2);
      vel[k] *= drag;
      vel[k + 2] *= drag;
      const fade = u < 0.15 ? u / 0.15 : (1 - u) / 0.85;
      const px = dir[k] * camRight.x + dir[k + 1] * camRight.y + dir[k + 2] * camRight.z,
        py = dir[k] * camUp.x + dir[k + 1] * camUp.y + dir[k + 2] * camUp.z;
      const along = Math.min(1, Math.hypot(px, py));
      const r = size[i] * (1 + grow[i] * u);
      o.position.set(pos[k], pos[k + 1], pos[k + 2]);
      o.quaternion.copy(camera.quaternion).multiply(spin.setFromAxisAngle(zAxis, Math.atan2(py, px)));
      o.scale.set(r * (1 + (stretch[i] - 1) * along), r * 2, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, tint.setRGB(col[k] * fade, col[k + 1] * fade, col[k + 2] * fade));
    }
    m.count = alive ? PUFFS : 0;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh
        ref={glow}
        args={[cloudGeometry, glowMaterial, GLOWS]}
        count={0}
        frustumCulled={false}
        renderOrder={3}
        raycast={() => undefined}
        dispose={null}
      />
      <instancedMesh
        ref={vapour}
        args={[cloudGeometry, vapourMaterial, PUFFS]}
        count={0}
        frustumCulled={false}
        renderOrder={2}
        raycast={() => undefined}
        dispose={null}
      />
    </>
  );
}
