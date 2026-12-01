/**
 * Each island's signature hole (PLAN_GOLF §2.1; layout in world/golfHole.ts):
 * the starter's hut with its cart, a striped apron and a tee box at the
 * cliff, a walkable practice green with a bunker, and across open sky the
 * island green: a satellite islet of the island's own rock with a stepped,
 * mown green, lipped bunkers, a pond spilling off the rim, trees framing the
 * flag and a ball on the lip of the cup.
 *
 * Click the island green: a tee shot flies the gap and drops. Click the
 * practice green: a putt rolls in. Click the tee box: a round starts. Click
 * the bag: a tip. The hut and the cart are solid (core/golfSites.ts); the
 * rest of the island side is flat and walkable.
 *
 * Cost: the ground is one mesh on the hub's bake material, the props one
 * static batch on the Models materials, the spill a ribbon on the falls'
 * material; its own lazy chunk.
 */
import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { Box, Cylinder, Ball, Sign } from "./Models";
import { StaticBatch, staticBatchMaterials } from "./StaticBatch";
import { NaturalTrees } from "./TreeArt";
import { fallMaterial } from "./IslandUnderside";
import { useEnvTier } from "./env/tier";
import { bakeRocks, rockMaterialShared } from "./env/Rocks";
import type { RockPiece } from "./env/placement";
import { hash01 } from "../core/coast";
import { GOLF_SITES } from "../core/golfSites";
import { walkHeightAt } from "../core/world";
import { golfFloor } from "../core/walkFloors";
import { GROUND_Y } from "../core/walkSurfaces";
import { useGame } from "../core/store";
import { sound } from "../core/sound";
import { showToast } from "../ui/toasts";
import { GOLF_HOLES, fieldAt, golfLiftAt, spillOf, toField, toWorld, type Field, type GolfWorld } from "./golfHole";
import { HOLE_LOOK, LAWN_Y, fallGeometry, fieldGeometry, rockGeometry } from "./golfHoleArt";

// The walker climbs the sculpted ground (core/walkFloors asks here).
golfFloor.at = (x, z, world) => {
  const lift = world ? golfLiftAt(world, x, z) : undefined;
  return lift === undefined ? undefined : GROUND_Y + lift;
};

export { cornerPieces } from "./golfHole";

const NAMES = {
  stanford: "The Foothills",
  korea: "Pine Terraces",
  home: "The Foothills",
} as const;
const noRaycast = () => {};

export function GolfPavilion({ world }: { world: GolfWorld }) {
  return (
    <>
      <Hole world={world} />
      {world !== "home" && <Hut world={world} />}
    </>
  );
}

function Hut({ world }: { world: "stanford" | "korea" }) {
  const site = GOLF_SITES[world];
  const [x, z] = site.pavilion;
  const y = walkHeightAt(site.prompt[0], site.prompt[1], world);
  const korea = world === "korea";
  const post = korea ? "#4a3326" : "#d8c29a";
  const roof = korea ? "#4f555b" : "#b5553c";
  const ink = korea ? "#2f4f7a" : "#2f6b3f";
  const board = korea ? "골프 · GOLF" : "GOLF";
  // The prompt is in front of the hut.
  const face = Math.atan2(site.prompt[0] - x, site.prompt[1] - z);
  return (
    <StaticBatch id={`golf-pavilion-${world}`}>
      <group
        position={[x, y, z]}
        rotation={[
          0,
          Math.abs(face) < 0.8 ? 0 : Math.abs(face) > 2.3 ? Math.PI : face,
          0,
        ]}
      >
        {/* Plinth, posts and the starter's counter. */}
        <Box
          p={[0, 0.08, 0]}
          s={[2.9, 0.16, 1.8]}
          c={korea ? "#8f8a80" : "#cdb48b"}
        />
        {[-1.1, 1.1].map((px) =>
          [-0.55, 0.55].map((pz) => (
            <Box
              key={`${px}${pz}`}
              p={[px, 1.1, pz]}
              s={[0.18, 2, 0.18]}
              c={post}
            />
          )),
        )}
        <Box
          p={[0.45, 0.62, -0.5]}
          s={[1.5, 0.92, 0.34]}
          c={korea ? "#5a4030" : "#c9ad7c"}
        />
        <Box
          p={[0.45, 1.1, -0.5]}
          s={[1.66, 0.07, 0.46]}
          c={korea ? "#3a2a20" : "#6d5236"}
        />
        {/* Roof: tiered tile, a ridge and a finial; Korea's eaves turn up. */}
        <Box p={[0, 2.18, 0]} s={[3.3, 0.16, 2.2]} c={roof} />
        <Box p={[0, 2.38, 0]} s={[2.7, 0.26, 1.6]} c={roof} />
        <Box p={[0, 2.62, 0]} s={[1.9, 0.24, 0.95]} c={roof} />
        <Box
          p={[0, 2.8, 0]}
          s={[1.2, 0.14, 0.3]}
          c={korea ? "#3d4348" : "#9a4632"}
        />
        {!korea && <Ball p={[0, 3.02, 0]} s={[0.13, 0.13, 0.13]} c="#e8dcc0" />}
        {korea &&
          [-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <Box
                key={`${sx}${sz}`}
                p={[sx * 1.68, 2.3, sz * 1.02]}
                s={[0.5, 0.12, 0.42]}
                r={[sz * 0.3, 0, -sx * 0.5]}
                c={roof}
              />
            )),
          )}
        {/* The bag on a stand, clubs up. */}
        <group position={[-0.7, 0, -0.2]}>
          <Cylinder
            p={[0, 0.5, 0]}
            s={[0.26, 0.9, 0.26]}
            c={HOLE_LOOK[world].accent}
          />
          {[-0.06, 0.05, 0.1].map((dx, i) => (
            <Cylinder
              key={i}
              p={[dx, 1.1, (i - 1) * 0.06]}
              s={[0.04, 0.4, 0.04]}
              c="#c9ccd0"
            />
          ))}
        </group>
        <Sign
          text={NAMES[world].toUpperCase()}
          p={[0.3, 1.72, 0.66]}
          size={[1.6, 0.42]}
        />
        {/* Planters at the front corners. */}
        {[-1.62, 1.62].map((px) => (
          <group key={px} position={[px, 0, 0.72]}>
            <Box
              p={[0, 0.2, 0]}
              s={[0.46, 0.4, 0.46]}
              c={korea ? "#77736b" : "#b98a5e"}
            />
            {[
              [-0.1, 0.08, "#f2a7b8"],
              [0.1, -0.06, korea ? "#f4f1e8" : "#f0c43c"],
              [0, 0.02, korea ? "#e8443a" : "#e86a52"],
            ].map(([dx, dz, c], i) => (
              <Ball
                key={i}
                p={[dx as number, 0.5 + i * 0.03, dz as number]}
                s={[0.13, 0.11, 0.13]}
                c={c as string}
              />
            ))}
          </group>
        ))}
        {korea && (
          <group position={[-2.05, 0, 1.15]}>
            <Box p={[0, 0.2, 0]} s={[0.5, 0.4, 0.5]} c="#9a978f" />
            <Cylinder p={[0, 0.6, 0]} s={[0.16, 0.5, 0.16]} c="#a3a097" />
            <Box p={[0, 1, 0]} s={[0.42, 0.32, 0.42]} c="#8f8c84" />
            <Box p={[0, 1.24, 0]} s={[0.66, 0.12, 0.66]} c="#85827a" />
          </group>
        )}
        {/* The board on the roof, both faces: findable from any side. */}
        <group position={[0, 3.3, 0]}>
          <Box p={[-0.9, -0.3, 0]} s={[0.08, 0.5, 0.08]} c={post} />
          <Box p={[0.9, -0.3, 0]} s={[0.08, 0.5, 0.08]} c={post} />
          <Sign
            text={board}
            p={[0, 0.12, 0.08]}
            size={[2.1, 0.6]}
            color="#f6f1df"
            ink={ink}
          />
          <group rotation={[0, Math.PI, 0]}>
            <Sign
              text={board}
              p={[0, 0.12, 0.08]}
              size={[2.1, 0.6]}
              color="#f6f1df"
              ink={ink}
            />
          </group>
        </group>
      </group>
    </StaticBatch>
  );
}

const TIPS = [
  "Golf tip: three presses. Start, set the power, then hit as the bar crosses the green line.",
  "Golf tip: on the green the arrows run downhill; aim above the hole on a slope.",
  "Golf tip: into the wind plays longer; the carry ring shows where a pure shot lands in it.",
  "Golf tip: from the rough or sand, take a club more; the lie chip says how much it costs.",
];

const geometries = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geometries.get(key);
  if (!g) geometries.set(key, (g = make()));
  return g;
}

/** A pennant in three hinged panels: the ripple runs out along it. */
function Pennant({ p, c, size = 1, phase = 0 }: { p: [number, number, number]; c: string; size?: number; phase?: number }) {
  const hinges = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    hinges.current.forEach((h, i) => {
      if (h) h.rotation.y = (i ? 0 : 0.3) + Math.sin(t * 4.6 + phase - i * 1.1) * (0.16 + i * 0.14) + Math.sin(t * 1.3 + phase) * 0.12;
    });
  });
  const w = 0.44 * size;
  const panel = (i: number): React.ReactNode => (
    <group
      ref={(node) => {
        hinges.current[i] = node;
      }}
      position={[i ? w : 0, 0, 0]}
    >
      <Box p={[w / 2, 0, 0]} s={[w * 1.04, (0.74 - i * 0.2) * size, 0.03]} c={c} sharp />
      {i < 2 && panel(i + 1)}
    </group>
  );
  return (
    <group position={p} userData={{ noBake: true }}>
      {panel(0)}
    </group>
  );
}

/** A point of a field's frame, on its ground. */
function onField(f: Field, a: number, b: number, lift = 0): [number, number, number] {
  const [x, z] = toWorld(f, a, b);
  return [x, LAWN_Y + (fieldAt(f, a, b)?.h ?? f.top) + lift, z];
}

function Hole({ world }: { world: GolfWorld }) {
  const L = GOLF_HOLES[world];
  const look = HOLE_LOOK[world];
  const korea = world === "korea",
    home = world === "home";
  const tier = useEnvTier();
  const fine = tier === "high";
  const F = L.isle;
  const C = L.corner;
  // The drawn lawn sits ~0.15 m above the walk floor: everything rests on it.
  const at = (x: number, z: number) => walkHeightAt(x, z, world) + LAWN_Y;
  const [smoothGround, flatGround] = useMemo(() => {
    const all = staticBatchMaterials().filter((m) => m.side === THREE.FrontSide);
    return [all.find((m) => !m.flatShading)!, all.find((m) => m.flatShading)!];
  }, []);
  const pin = onField(F, F.pin[0], F.pin[1]);
  const cup = C ? onField(C, C.pin[0], C.pin[1]) : pin;
  const [tx, tz] = L.tee;
  const ty = LAWN_Y + 0.32;
  const ball = useRef<THREE.Group>(null);
  const shot = useRef({ kind: "", t: 0, sx: 0, sy: 0, sz: 0, tip: 0 });
  useFrame((_, dt) => {
    const r = shot.current,
      b = ball.current;
    if (!b || !r.kind) return;
    r.t += Math.min(dt, 0.1);
    b.visible = true;
    if (r.kind === "putt") {
      // A putt rolls to the cup, slows and drops in.
      const u = Math.min(1, r.t / 1.6),
        k = 1 - (1 - u) * (1 - u);
      const x = r.sx + (cup[0] - r.sx) * k,
        z = r.sz + (cup[2] - r.sz) * k;
      const [ca, cb] = toField(C!, x, z);
      b.position.set(x, LAWN_Y + (fieldAt(C!, ca, cb)?.h ?? 0) + 0.07 - (u >= 1 ? Math.min(0.12, (r.t - 1.6) * 0.6) : 0), z);
      if (u >= 1 && r.t - 1.6 < dt) sound("rim", { gain: 0.5 });
      if (r.t > 2.2) {
        r.kind = "";
        b.visible = false;
        showToast(`In the hole! Play ${NAMES[world]} at the starter's hut (K).`);
      }
      return;
    }
    // The tee shot: over the gap, one hop on the green, then a roll in.
    const FLY = 1.9,
      HOP = 0.45,
      ROLL = 1.3;
    const d = Math.hypot(pin[0] - tx, pin[2] - tz);
    const short = 1 - 2.4 / d,
      hop = 1 - 1.1 / d;
    const along = (u: number, y: number) => b.position.set(tx + (pin[0] - tx) * u, y, tz + (pin[2] - tz) * u);
    const gy = pin[1] + 0.08;
    if (r.t < FLY) {
      const u = r.t / FLY;
      along(u * short, ty + 0.1 + (gy - ty - 0.1) * u + 7.5 * 4 * u * (1 - u));
    } else if (r.t < FLY + HOP) {
      const u = (r.t - FLY) / HOP;
      if (r.t - FLY < dt) sound("tap", { gain: 0.3 });
      along(short + (hop - short) * u, gy + 0.5 * 4 * u * (1 - u));
    } else {
      const u = Math.min(1, (r.t - FLY - HOP) / ROLL),
        k = 1 - (1 - u) * (1 - u);
      along(hop + (1 - hop) * k, gy - (u >= 1 ? Math.min(0.14, (r.t - FLY - HOP - ROLL) * 0.6) : 0));
      if (u >= 1 && r.t - FLY - HOP - ROLL < dt) sound("rim", { gain: 0.6 });
      if (r.t > FLY + HOP + ROLL + 0.6) {
        r.kind = "";
        b.visible = false;
        showToast(home ? "A hole in one over the gap!" : `A hole in one over the gap! Play ${NAMES[world]} at the starter's hut (K).`);
      }
    }
  });
  // Click the flag: a tee shot flies out to it.
  const fly = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const r = shot.current;
    if (r.kind) return;
    r.kind = "tee";
    r.t = 0;
    sound("tap", { gain: 0.5 });
  };
  // Click the practice green: a putt from there (or its far edge).
  const putt = (e: ThreeEvent<MouseEvent>) => {
    const r = shot.current;
    const [a, b] = toField(C!, e.point.x, e.point.z);
    const g = fieldAt(C!, a, b);
    if (!g || (g.zone !== "green" && g.zone !== "collar")) return;
    e.stopPropagation();
    if (r.kind) return;
    r.sx = e.point.x;
    r.sz = e.point.z;
    if (Math.hypot(r.sx - cup[0], r.sz - cup[2]) < 1) [r.sx, , r.sz] = onField(C!, C!.green[0] - C!.green[2] * 0.7, C!.green[1]);
    r.kind = "putt";
    r.t = 0;
    sound("tap", { gain: 0.35 });
  };
  // Click the tee box: start a round.
  const play = (e: ThreeEvent<MouseEvent>) => {
    if (home || Math.abs(e.point.x - tx) > 1.5 || Math.abs(e.point.z - tz) > 1.5 || e.point.y < LAWN_Y + 0.1) return;
    e.stopPropagation();
    useGame.getState().go("golf");
  };
  const tip = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    showToast(TIPS[shot.current.tip++ % TIPS.length]);
  };
  const spill = useMemo(() => spillOf(F), [F]);
  const trees = useMemo(() => F.trees.map(([a, b, species, size], i) => ({ p: onField(F, a, b, -0.05), species, size, variant: i })), [F]);
  // Boulders where the pond spills and along the rim: the island's own
  // granite (env/Rocks: its material, one baked mesh), each a larger stone
  // with one or two smaller ones leaning on it, bases sunk in the turf.
  const stones = useMemo(
    () =>
      cached(`stones-${world}`, () => {
        const pieces: RockPiece[] = [];
        const group = (a: number, b: number, s: number, wet: number) => {
          // Onto the land: a stone past the rim would hang in the air.
          for (let n = 0; n < 9 && !((fieldAt(F, a, b)?.rho ?? 2) < 0.93); n++) [a, b] = [a * 0.94, b * 0.94];
          for (let k = 0; k < 3; k++) {
            const i = pieces.length;
            const h = (n: number) => hash01(i, n, 131);
            if (k === 2 && h(0) < 0.45) continue;
            const r = k ? s * (0.3 + h(1) * 0.22) : s * 0.92,
              t = h(2) * 6.3,
              d = k ? s * 0.95 + r * 0.5 : 0;
            const variant = k ? 2 : ([2, 3, 0, 2] as const)[i % 4];
            const height = (variant === 2 ? 0.9 : 0.45) * (0.85 + h(3) * 0.3);
            const ka = a + Math.cos(t) * d,
              kb = b + Math.sin(t) * d;
            if (!((fieldAt(F, ka, kb)?.rho ?? 2) < 0.98)) continue;
            const [x, y, z] = onField(F, ka, kb);
            pieces.push({ x, y: y - r * height * (variant === 2 ? 0.34 : 0.18), z, size: r, height, angle: h(4) * 6.3, variant, tone: h(5) - wet });
          }
        };
        const [pa, pb] = F.pond!,
          [da, db] = spill.dir;
        for (const [side, t, s] of [
          [-0.95, 0.4, 0.55],
          [1, 0.3, 0.42],
          [-0.9, spill.reach * 0.75, 0.38],
          [0.95, spill.reach * 0.85, 0.5],
        ])
          group(pa + da * (t + 0.6) - db * side, pb + db * (t + 0.6) + da * side, s, 1.1);
        for (const [a, b, s] of [
          [-F.ra * 0.6, -F.rb * 0.66, 0.6],
          [F.ra * 0.2, F.rb * 0.86, 0.5],
          [F.ra * 0.84, -F.rb * 0.3, 0.42],
          [-F.ra * 0.9, F.rb * 0.1, 0.5],
          [F.neck!.a + F.neck!.half + 0.2, -F.rb * 0.86, 0.45],
        ])
          group(a, b, s, 0);
        return bakeRocks(world, pieces)!;
      }),
    [world, F, spill],
  );
  const blooms = korea ? ["#f2a7b8", "#f4f1e8", "#e8443a"] : home ? ["#f2a7b8", "#f0c43c", "#b99be0", "#f4f1e8"] : ["#f0c43c", "#f4f1e8", "#e86a52"];
  const fwdYaw = Math.atan2(F.b[0], F.b[1]);
  const cell = fine ? 0.32 : tier === "medium" ? 0.45 : 0.6;
  /** A point by the tee, in the tee's frame. */
  const byTee = (a: number, b: number): [number, number, number] => {
    const [x, z] = toWorld({ ...F, at: L.tee }, a, b);
    return [x, at(x, z), z];
  };
  const n = F.neck!;
  return (
    <>
      <mesh geometry={cached(`isle-${world}-${cell}`, () => fieldGeometry(world, F, cell))} material={smoothGround} castShadow receiveShadow dispose={null} />
      {C && <mesh geometry={cached(`corner-${world}-${cell}`, () => fieldGeometry(world, C, cell * 0.8))} material={smoothGround} onClick={putt} castShadow receiveShadow dispose={null} />}
      <mesh geometry={cached(`rock-${world}-${fine}`, () => rockGeometry(world, fine ? 44 : 28))} material={flatGround} onClick={play} castShadow receiveShadow dispose={null} />
      <mesh geometry={cached(`fall-${world}`, () => fallGeometry(F))} material={fallMaterial} raycast={noRaycast} renderOrder={2} dispose={null} />
      {stones && <mesh geometry={stones} material={rockMaterialShared} castShadow receiveShadow raycast={noRaycast} dispose={null} />}
      <NaturalTrees trees={trees} />
      <StaticBatch id={`golf-hole-${world}`}>
        {/* The green: cup, a ball on the lip. */}
        <Cylinder p={[pin[0], pin[1] + 0.012, pin[2]]} s={[0.26, 0.012, 0.26]} c="#ffffff" />
        <Cylinder p={[pin[0], pin[1] + 0.016, pin[2]]} s={[0.17, 0.012, 0.17]} c="#161d15" />
        <Ball p={onField(F, F.pin[0] + 0.14, F.pin[1] - 0.3, 0.08)} s={[0.075, 0.075, 0.075]} c="#ffffff" />
        {/* Flowers in the rough (high tier). */}
        {fine &&
          Array.from({ length: 34 }, (_, i) => {
            const t = (i * 2.399) % (Math.PI * 2),
              k = 0.72 + 0.05 * ((i * 7) % 5);
            const a = Math.cos(t) * F.ra * k,
              b = Math.sin(t) * F.rb * k;
            const g = fieldAt(F, a, b);
            if (!g || (g.zone !== "rough" && g.zone !== "rim")) return null;
            return <Ball key={`f${i}`} p={onField(F, a, b, 0.09)} s={[0.11, 0.1, 0.11]} c={blooms[i % blooms.length]} />;
          })}
        {/* A rake by the front bunker. */}
        <group position={onField(F, F.traps[0][0] + F.traps[0][2] * 0.5, F.traps[0][1] - F.traps[0][3] - 0.75)} rotation={[0, fwdYaw + 0.6, 0]}>
          <Cylinder p={[0, 0.1, 0]} s={[0.025, 1.5, 0.025]} r={[Math.PI / 2 - 0.08, 0, 0]} c="#c9a36a" />
          <Box p={[0, 0.06, 0.75]} s={[0.5, 0.05, 0.06]} c="#5a4a38" sharp />
        </group>
        {korea && (
          // A stone lantern keeps the green.
          <group position={onField(F, -3.2, -F.rb * 0.72)}>
            <Box p={[0, 0.16, 0]} s={[0.5, 0.32, 0.5]} c="#9a978f" />
            <Cylinder p={[0, 0.62, 0]} s={[0.14, 0.6, 0.14]} c="#a3a097" />
            <Box p={[0, 1.06, 0]} s={[0.42, 0.3, 0.42]} c="#8f8c84" />
            <Box p={[0, 1.3, 0]} s={[0.7, 0.12, 0.7]} c="#85827a" />
            <Ball p={[0, 1.44, 0]} s={[0.1, 0.1, 0.1]} c="#85827a" />
          </group>
        )}
        {/* Posts and rope along the neck. */}
        {Array.from({ length: Math.floor((-F.rb * 0.8 - n.from - 3) / 2.4) + 1 }, (_, i) =>
          [-1, 1].map((sd) => {
            const q = onField(F, n.a + sd * (n.half - 0.12), n.from + 3 + i * 2.4);
            return <Cylinder key={`n${i}${sd}`} p={[q[0], q[1] + 0.24, q[2]]} s={[0.07, 0.55, 0.07]} c={korea ? "#b3b0a6" : "#b08a5c"} />;
          }),
        )}
        {/* The tee: markers, a ball teed up, a bench and the hole's sign. */}
        {[-1, 1].map((sd) => {
          const q = byTee(sd * 0.95, 0.55);
          return <Ball key={sd} p={[q[0], q[1] + 0.1, q[2]]} s={[0.15, 0.15, 0.15]} c={look.flag} />;
        })}
        <Cylinder p={[byTee(0, 0.3)[0], ty + 0.05, byTee(0, 0.3)[2]]} s={[0.02, 0.1, 0.02]} c="#f4f1e8" />
        <Ball p={[byTee(0, 0.3)[0], ty + 0.14, byTee(0, 0.3)[2]]} s={[0.06, 0.06, 0.06]} c="#ffffff" />
        <group position={byTee(-2.1, 0.4)} rotation={[0, fwdYaw + Math.PI, 0]}>
          <Box p={[0, 0.7, 0]} s={[0.1, 1.4, 0.1]} c={korea ? "#4a3326" : "#6d5236"} />
          <Sign text={korea ? "17 · 섬 그린" : "17 · THE POINT"} p={[0, 1.25, 0.07]} size={[1.25, 0.36]} color="#f6f1df" ink={korea ? "#2f4f7a" : "#2f6b3f"} />
        </group>
        {C && (
          <>
            {/* The practice green: cup and practice balls. */}
            <Cylinder p={[cup[0], cup[1] + 0.012, cup[2]]} s={[0.24, 0.01, 0.24]} c="#ffffff" />
            <Cylinder p={[cup[0], cup[1] + 0.016, cup[2]]} s={[0.15, 0.01, 0.15]} c="#161d15" />
            <Cylinder p={[cup[0], cup[1] + 1.2, cup[2]]} s={[0.04, 2.4, 0.04]} c="#f6f2e6" />
            {[
              [-0.55, 0.3],
              [-0.3, -0.45],
              [0.1, 0.5],
              [-0.72, -0.1],
            ].map(([u, v], i) => (
              <Ball key={`b${i}`} p={onField(C, C.green[0] + u * C.green[2], C.green[1] + v * C.green[3], 0.06)} s={[0.05, 0.05, 0.05]} c="#ffffff" />
            ))}
            {/* The parked cart. */}
            <group position={[C.cart[0], at(C.cart[0], C.cart[1]), C.cart[1]]} rotation={[0, C.cart[2], 0]}>
              {[-0.56, 0.56].map((wx) => [-0.78, 0.8].map((wz) => <Cylinder key={`${wx}${wz}`} p={[wx, 0.22, wz]} s={[0.44, 0.16, 0.44]} r={[0, 0, Math.PI / 2]} c="#26282a" />))}
              <Box p={[0, 0.48, 0]} s={[1.18, 0.32, 2.3]} c="#f1efe8" />
              <Box p={[0, 0.82, 0.86]} s={[1.14, 0.42, 0.58]} c="#f1efe8" />
              <Box p={[0, 0.75, -0.12]} s={[1.06, 0.16, 0.56]} c="#3a3f44" />
              <Box p={[0, 1.08, -0.42]} s={[1.06, 0.5, 0.1]} c="#3a3f44" />
              {[-0.52, 0.52].map((wx) => [-0.46, 0.62].map((wz) => <Cylinder key={`p${wx}${wz}`} p={[wx, 1.45, wz]} s={[0.06, 1.1, 0.06]} c="#c9ccd0" />))}
              <Box p={[0, 2.03, 0.08]} s={[1.3, 0.08, 1.7]} c={korea ? "#2f4f7a" : "#2f6b3f"} />
              <Cylinder p={[0.2, 1.05, -0.92]} s={[0.32, 0.85, 0.32]} r={[-0.35, 0, 0]} c={look.accent} />
            </group>
          </>
        )}
      </StaticBatch>
      {/* Click the bag: a tip. */}
      {C && (
        <group onClick={tip} position={[C.bag[0], at(C.bag[0], C.bag[1]), C.bag[1]]}>
          <Cylinder p={[0, 0.45, 0]} s={[0.3, 0.85, 0.3]} r={[0.12, 0, 0.1]} c={look.accent} />
          {[-0.07, 0.05, 0.1].map((dx, i) => (
            <Cylinder key={i} p={[dx, 1.02, (i - 1) * 0.06]} s={[0.04, 0.4, 0.04]} c="#c9ccd0" />
          ))}
        </group>
      )}
      <group ref={ball} visible={false}>
        <Ball s={[0.09, 0.09, 0.09]} c="#ffffff" />
      </group>
      {/* The flag: click it for a tee shot; it flutters (outside the batch). */}
      <group onClick={fly}>
        <Cylinder p={[pin[0], pin[1] + 2.5, pin[2]]} s={[0.055, 5, 0.055]} c="#f6f2e6" />
        <Ball p={[pin[0], pin[1] + 5.04, pin[2]]} s={[0.1, 0.1, 0.1]} c={look.flag} />
        <Pennant p={[pin[0], pin[1] + 4.5, pin[2]]} c={look.flag} size={1.5} />
      </group>
      {C && <Pennant p={[cup[0], cup[1] + 2.05, cup[2]]} c={korea ? "#f0c43c" : "#f4f1e8"} size={0.62} phase={1.3} />}
    </>
  );
}
