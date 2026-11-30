/**
 * The golfer (PLAN_GOLF G7): your own avatar (the shared Character, with
 * its look from the save) standing to the ball, its pose driven by the
 * meter: address and a waggle, the backswing as the bar rises, the
 * downswing as it returns, impact, and a held follow-through while the
 * ball flies; a pendulum stroke on the green. The body is keyframed; both
 * hands are reached to the club's grip with the gym's two-bone IK
 * (exercisePose), so the club sits in the hands. No allocation per frame.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Character } from "../../world/Models";
import { useGame } from "../../core/store";
import { meterValue } from "../../core/golf/shot";
import type { Pose } from "../../world/character/locomotion";
import { playerPose } from "../../world/character/playerPose";
import { frame, neutral, reachArm, solveBody, toWorld, FLOOR } from "../../world/character/exercisePose";
import type { HoleField } from "../../core/golf/terrain";
import { useGolf } from "./store";
import { ballView } from "./GolfBall";
import { ride, SEAT } from "./cart";
import { seatPose } from "../../world/character/locomotion";

/** Real-size golfer: the rig at its exercise scale, grown to ~1.75 m. */
const GS = 1.4;
type Key = { cp: number; cy: number; hy: number; kl: number; kr: number; al: number; ar: number; hp: number; hyw: number; grip: [number, number, number]; head: [number, number, number] };
/** Keyframes in golfer space: +x toward the target, +z toward the ball, metres. */
const ADDRESS: Key = { cp: 0.5, cy: 0, hy: 0, kl: 0.28, kr: 0.28, al: 0.12, ar: 0.12, hp: 0.4, hyw: 0, grip: [0.06, 0.78, 0.3], head: [0, 0.03, 0.66] };
const HALF_BACK: Key = { cp: 0.45, cy: -0.7, hy: -0.25, kl: 0.38, kr: 0.25, al: 0.15, ar: 0.1, hp: 0.4, hyw: 0.35, grip: [-0.42, 1.0, 0.28], head: [-0.62, 1.78, 0.24] };
const TOP: Key = { cp: 0.4, cy: -1.25, hy: -0.5, kl: 0.45, kr: 0.22, al: 0.2, ar: 0.08, hp: 0.42, hyw: 0.6, grip: [-0.28, 1.5, 0.1], head: [0.52, 1.62, -0.2] };
const IMPACT: Key = { cp: 0.48, cy: 0.18, hy: 0.42, kl: 0.18, kr: 0.36, al: 0.08, ar: 0.2, hp: 0.38, hyw: -0.1, grip: [0.11, 0.8, 0.3], head: [0, 0.03, 0.66] };
const HALF_THRU: Key = { cp: 0.3, cy: 0.9, hy: 0.8, kl: 0.12, kr: 0.5, al: 0.05, ar: 0.25, hp: 0.15, hyw: -0.5, grip: [0.5, 1.02, 0.24], head: [0.82, 1.78, 0.18] };
const FINISH: Key = { cp: 0.08, cy: 1.5, hy: 1.1, kl: 0.1, kr: 0.62, al: 0.02, ar: -0.45, hp: 0, hyw: -0.85, grip: [0.24, 1.48, -0.06], head: [-0.36, 1.72, -0.66] };

const k = { cp: 0, cy: 0, hy: 0, kl: 0, kr: 0, al: 0, ar: 0, hp: 0, hyw: 0, grip: [0, 0, 0] as [number, number, number], head: [0, 0, 0] as [number, number, number] };
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
function mix(a: Key, b: Key, u: number) {
  const t = ease(u);
  k.cp = a.cp + (b.cp - a.cp) * t;
  k.cy = a.cy + (b.cy - a.cy) * t;
  k.hy = a.hy + (b.hy - a.hy) * t;
  k.kl = a.kl + (b.kl - a.kl) * t;
  k.kr = a.kr + (b.kr - a.kr) * t;
  k.al = a.al + (b.al - a.al) * t;
  k.ar = a.ar + (b.ar - a.ar) * t;
  k.hp = a.hp + (b.hp - a.hp) * t;
  k.hyw = a.hyw + (b.hyw - a.hyw) * t;
  for (let i = 0; i < 3; i++) {
    k.grip[i] = a.grip[i] + (b.grip[i] - a.grip[i]) * t;
    k.head[i] = a.head[i] + (b.head[i] - a.head[i]) * t;
  }
}
/** Along a chain of keyframes at progress u ∈ [0, 1]. */
function along(keys: readonly Key[], u: number) {
  const n = keys.length - 1;
  const f = Math.max(0, Math.min(0.9999, u)) * n;
  const i = Math.floor(f);
  mix(keys[i], keys[i + 1], f - i);
}
const BACK = [ADDRESS, HALF_BACK, TOP] as const;
const DOWN = [TOP, HALF_BACK, IMPACT] as const;
const THRU = [IMPACT, HALF_THRU, FINISH] as const;

/** Where the golfer stands and what the swing is doing (written each frame). */
const g = { x: 0, z: 0, y: 0, heading: 0, putt: false, d: 0.66, on: false, seated: false };
const tmpA = new THREE.Vector3(),
  tmpB = new THREE.Vector3(),
  dir = new THREE.Vector3();

/** IK target in the rig's own (unscaled) frame from golfer-space metres. */
function target(lx: number, ly: number, lz: number, out: THREE.Vector3) {
  return toWorld(lx / GS, FLOOR + ly / GS, lz / GS, out);
}

function golfPose(p: Pose) {
  if (!g.on) return;
  neutral(p);
  if (g.seated) {
    // In the cart: seated, hands forward on the wheel.
    seatPose(p, 1);
    p.armL = p.armR = 0.95;
    p.elbowL = p.elbowR = 0.7;
    p.walk = 0;
    return;
  }
  frame.x = g.x;
  frame.z = g.z;
  frame.heading = g.heading;
  p.chestPitch = k.cp;
  p.chestYaw = k.cy;
  p.hipYaw = k.hy;
  p.kneeL = k.kl;
  p.kneeR = k.kr;
  p.hipL = k.kl * 0.55;
  p.hipR = k.kr * 0.55;
  p.ankleL = k.al;
  p.ankleR = k.ar;
  p.headPitch = k.hp;
  p.headYaw = k.hyw;
  p.lean = -0.02;
  solveBody(p);
  // Left hand above the right on the grip, both reached by IK.
  dir.set(k.head[0] - k.grip[0], k.head[1] - k.grip[1], k.head[2] - k.grip[2]).normalize();
  target(k.grip[0] - dir.x * 0.05, k.grip[1] - dir.y * 0.05, k.grip[2] - dir.z * 0.05, tmpA);
  reachArm(p, 1, tmpA);
  target(k.grip[0] + dir.x * 0.06, k.grip[1] + dir.y * 0.06, k.grip[2] + dir.z * 0.06, tmpB);
  reachArm(p, -1, tmpB);
  p.walk = 0;
}

export function GolfGolfer({ field }: { field: HoleField }) {
  const root = useRef<THREE.Group>(null);
  const club = useRef<THREE.Group>(null);
  const color = useGame((s) => s.save.color),
    hat = useGame((s) => s.save.hat);
  const st = useMemo(() => ({ thru: 0, lastLog: -1 }), []);
  useEffect(() => {
    playerPose.override = golfPose;
    return () => {
      if (playerPose.override === golfPose) playerPose.override = null;
      g.on = false;
    };
  }, []);
  useFrame((_, delta) => {
    const s = useGolf.getState();
    const r = s.round;
    const grp = root.current,
      c = club.current;
    if (!grp || !c) return;
    const show = !!r && (r.phase === "address" || r.phase === "flight" || r.phase === "rest") && ballView.visible;
    grp.visible = c.visible = show;
    g.on = show;
    if (!show || !r) return;
    g.seated = ride.on;
    c.visible = !ride.on;
    if (ride.on) {
      // Hips on the driver's seat (the rig's hips sit ~0.73 m above its feet).
      const cs = Math.cos(ride.heading),
        sn = Math.sin(ride.heading);
      grp.position.set(ride.x + SEAT.x * cs - 0.12 * sn, ride.y + SEAT.y - 0.73, ride.z - SEAT.x * sn - 0.12 * cs);
      grp.rotation.set(0, ride.heading, 0);
      return;
    }
    // Stand to the ball where it was struck (during the flight and rest) or
    // where it lies now (address).
    const flying = r.phase !== "address" && r.last;
    const bx = flying ? r.last!.record.from.x : r.players[r.turn].ball.x,
      bz = flying ? r.last!.record.from.z : r.players[r.turn].ball.z;
    const aim = flying ? r.last!.record.input.aim : s.aim;
    const putt = flying ? r.last!.record.input.club === "P" : s.club === "P";
    g.putt = putt;
    g.d = putt ? 0.5 : 0.66;
    g.heading = Math.PI / 2 - aim;
    const fx = Math.sin(g.heading),
      fz = Math.cos(g.heading);
    const rx = bx - fx * g.d,
      rz = bz - fz * g.d;
    const gy = field.height(rx, rz);
    g.x = rx;
    g.z = rz;
    g.y = gy;
    grp.position.set(rx, gy, rz);
    grp.rotation.set(0, g.heading, 0);
    // The swing from the meter (address) or the clock (after the strike).
    const t = performance.now();
    if (r.phase === "address") {
      st.thru = 0;
      const m = s.meter;
      if (m.phase === "up") along(putt ? PUTT_BACK : BACK, meterValue(m, t) / (putt ? 1 : 1.0));
      else if (m.phase === "down") {
        const top = Math.min(1, m.power);
        along(DOWN, 1 - Math.max(0, meterValue(m, t)) / Math.max(0.05, m.power));
        // A short backswing never reached the top: scale the arc down.
        if (top < 1) blendToward(ADDRESS, 1 - top);
      } else {
        const a = putt ? PUTT_ADDR : ADDRESS;
        mix(a, a, 0);
        // A small waggle while settling.
        k.grip[0] += Math.sin(t / 420) * 0.012;
      }
    } else {
      st.thru = Math.min(1, st.thru + delta / (putt ? 0.5 : 0.45));
      along(putt ? PUTT_THRU : THRU, st.thru);
    }
    // The club: from the hands to the head, in world space.
    const c0 = Math.cos(g.heading),
      s0 = Math.sin(g.heading);
    const wx = (lx: number, lz: number) => rx + lx * c0 + lz * s0;
    const wz = (lx: number, lz: number) => rz - lx * s0 + lz * c0;
    tmpA.set(wx(k.grip[0], k.grip[2]), gy + k.grip[1], wz(k.grip[0], k.grip[2]));
    tmpB.set(wx(k.head[0], k.head[2]), gy + k.head[1], wz(k.head[0], k.head[2]));
    c.position.copy(tmpA);
    c.lookAt(tmpB);
    c.scale.set(1, 1, tmpA.distanceTo(tmpB));
  }, -4);
  return (
    <>
      <group ref={root} scale={GS} visible={false}>
        <Character player marker={false} color={color} hat={hat} scale={0.65} />
      </group>
      <group ref={club} visible={false}>
        {/* Shaft along +z (scaled to the hands-to-head distance) and a head. */}
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.006, 1, 5]} />
          <meshStandardMaterial color="#c9ccd0" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.98]}>
          <boxGeometry args={[0.03, 0.03, 0.04]} />
          <meshStandardMaterial color="#2b2f33" roughness={0.4} />
        </mesh>
      </group>
    </>
  );
}

/** Pull the current keyframe part of the way back toward another. */
function blendToward(to: Key, u: number) {
  const t = Math.max(0, Math.min(1, u));
  k.cy += (to.cy - k.cy) * t;
  k.hy += (to.hy - k.hy) * t;
  for (let i = 0; i < 3; i++) {
    k.grip[i] += (to.grip[i] - k.grip[i]) * t;
    k.head[i] += (to.head[i] - k.head[i]) * t;
  }
}

/** The putting stroke: a short pendulum back and through along the line. */
const PUTT_ADDR: Key = { ...ADDRESS, cp: 0.62, kl: 0.18, kr: 0.18, hp: 0.55, grip: [0.02, 0.72, 0.24], head: [0, 0.02, 0.5] };
const PUTT_TOP: Key = { ...PUTT_ADDR, cy: -0.12, grip: [-0.14, 0.75, 0.24], head: [-0.32, 0.08, 0.5] };
const PUTT_FIN: Key = { ...PUTT_ADDR, cy: 0.14, grip: [0.16, 0.75, 0.24], head: [0.36, 0.1, 0.5] };
const PUTT_BACK = [PUTT_ADDR, PUTT_TOP] as const;
const PUTT_THRU = [PUTT_TOP, PUTT_ADDR, PUTT_FIN] as const;
