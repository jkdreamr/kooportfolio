/**
 * The starter's pavilion on each island (PLAN_GOLF §2.1): four posts, a
 * roof, a golf bag, a flag on a small practice green and a sign. Stanford:
 * sandstone posts under a red tile roof. Korea: dark timber under a curved
 * grey tile roof, with a stone lantern. Models primitives in one static
 * batch (the hub's own material program); its own lazy chunk. Around it,
 * a little golf course that reads from the village view: a bright
 * putting green with a mown collar, a cup and a fluttering flag (click it:
 * a mini-putt drops a ball in), a bunker with its lip, a striped approach
 * from a tee box (click: start a round) to a chipping flag, practice balls,
 * a golf bag inside the walk solid (click: a tip), a cart path and the cart parked beside the
 * pavilion inside its walk solid, and a GOLF board on the roof. The flat
 * pieces are walkable; only the pavilion and the cart are solid.
 */
import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { Box, Cylinder, Ball, Sign } from "./Models";
import { StaticBatch } from "./StaticBatch";
import { GOLF_SITES } from "../core/golfSites";
import { walkHeightAt } from "../core/world";
import { useGame } from "../core/store";
import { sound } from "../core/sound";
import { showToast } from "../ui/toasts";

export function GolfPavilion({ world }: { world: "stanford" | "korea" }) {
  const site = GOLF_SITES[world];
  const [x, z] = site.pavilion;
  const y = walkHeightAt(site.prompt[0], site.prompt[1], world);
  const korea = world === "korea";
  const post = korea ? "#4a3326" : "#d8c29a";
  const roof = korea ? "#4f555b" : "#b5553c";
  // The prompt is in front (+z toward the walker for Stanford, the same for Korea).
  const face = site.prompt[1] > site.pavilion[1] ? 0 : Math.PI;
  return (
    <>
      <Landscape world={world} />
      <StaticBatch id={`golf-pavilion-${world}`}>
        <group position={[x, y, z]} rotation={[0, face, 0]}>
          {/* Floor and posts. */}
          <Box
            p={[0, 0.08, 0]}
            s={[2.6, 0.16, 1.5]}
            c={korea ? "#8f8a80" : "#cdb48b"}
          />
          {[-1.1, 1.1].map((px) =>
            [-0.55, 0.55].map((pz) => (
              <Box
                key={`${px}${pz}`}
                p={[px, 1.1, pz]}
                s={[0.16, 2, 0.16]}
                c={post}
              />
            )),
          )}
          {/* Roof: Korea's eaves turn up at the ends. */}
          <Box p={[0, 2.18, 0]} s={[3, 0.18, 1.9]} c={roof} />
          <Box p={[0, 2.42, 0]} s={[2.4, 0.3, 1.3]} c={roof} />
          {korea && (
            <>
              <Box
                p={[-1.55, 2.3, 0]}
                s={[0.25, 0.14, 1.95]}
                r={[0, 0, 0.45]}
                c={roof}
              />
              <Box
                p={[1.55, 2.3, 0]}
                s={[0.25, 0.14, 1.95]}
                r={[0, 0, -0.45]}
                c={roof}
              />
            </>
          )}
          {/* The bag on a stand, clubs up. */}
          <group position={[-0.7, 0, -0.2]}>
            <Cylinder
              p={[0, 0.5, 0]}
              s={[0.26, 0.9, 0.26]}
              c={korea ? "#2f4f7a" : "#8c2a24"}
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
            text={korea ? "PINE TERRACES" : "THE FOOTHILLS"}
            p={[0.3, 1.55, 0.62]}
            size={[1.6, 0.42]}
          />

          {korea && (
            <group position={[-1.75, 0, 1.15]}>
              <Box p={[0, 0.2, 0]} s={[0.5, 0.4, 0.5]} c="#9a978f" />
              <Cylinder p={[0, 0.6, 0]} s={[0.16, 0.5, 0.16]} c="#a3a097" />
              <Box p={[0, 1, 0]} s={[0.42, 0.32, 0.42]} c="#8f8c84" />
              <Box p={[0, 1.24, 0]} s={[0.66, 0.12, 0.66]} c="#85827a" />
            </group>
          )}
          {/* The board on the roof, both faces: findable from any side. */}
          <group position={[0, 2.95, 0]}>
            <Box p={[-0.9, -0.3, 0]} s={[0.08, 0.5, 0.08]} c={post} />
            <Box p={[0.9, -0.3, 0]} s={[0.08, 0.5, 0.08]} c={post} />
            <Sign
              text={korea ? "골프 · GOLF" : "GOLF"}
              p={[0, 0.12, 0.08]}
              size={[2.1, 0.6]}
              color="#f6f1df"
              ink={korea ? "#2f4f7a" : "#2f6b3f"}
            />
            <group rotation={[0, Math.PI, 0]}>
              <Sign
                text={korea ? "골프 · GOLF" : "GOLF"}
                p={[0, 0.12, 0.08]}
                size={[2.1, 0.6]}
                color="#f6f1df"
                ink={korea ? "#2f4f7a" : "#2f6b3f"}
              />
            </group>
          </group>
        </group>
      </StaticBatch>
    </>
  );
}

/** World-space layout of each island's golf corner (walkable ground):
 * the putting green [x, z, rx, rz] and its cup, the bunker beside it, a
 * striped approach from the tee box toward a chipping flag, a cart path,
 * and the cart parked inside the pavilion's walk solid. */
export const CORNER = {
  stanford: {
    green: [25.4, 71.7, 4.2, 1.95],
    cup: [26.9, 71.5],
    bunker: [19.4, 73.2, 1.2, 0.7],
    tee: [10.9, 72.8],
    fairway: [1.6, 9.8, 72.3, 2.6],
    chip: [-0.6, 72.3, 1.7, 1.2],
    path: [17.2, 71.2, 21.5, 72],
    cart: [16.35, 70.5, Math.PI],
    bag: [15.55, 71.4],
  },
  korea: {
    green: [-33.6, -35.9, 2.1, 1.35],
    cup: [-34.2, -36.2],
    bunker: [-31.6, -33.4, 0.9, 0.5],
    tee: [-27.4, -35.3],
    fairway: [-31.9, -28.6, -35.4, 1.7],
    chip: [-26.9, -27.9, 1.3, 1.0],
    path: [-33.2, -38.1, -34, -37.1],
    cart: [-34.3, -38.9, -Math.PI / 2],
    bag: [-32.85, -39.7],
  },
} as const;

/** Every piece's footprint [x, z, rx, rz] (for the land test). */
export function cornerPieces(world: "stanford" | "korea"): [string, number, number, number, number][] {
  const L = CORNER[world];
  const [f0, f1, fz, fw] = L.fairway;
  return [
    ["green", L.green[0], L.green[1], L.green[2] + 0.75, L.green[3] + 0.75],
    ["chip", L.chip[0], L.chip[1], L.chip[2] + 0.75, L.chip[3] + 0.75],
    ["bunker", L.bunker[0], L.bunker[1], L.bunker[2] + 0.35, L.bunker[3] + 0.3],
    ["tee", L.tee[0], L.tee[1], 0.9, 0.9],
    ["fairway", (f0 + f1) / 2, fz + fw * 0.2, Math.abs(f1 - f0) / 2, fw * 0.6],
    ["path", (L.path[0] + L.path[2]) / 2, (L.path[1] + L.path[3]) / 2, 0.65, 0.65],
  ];
}

const TIPS = [
  "Golf tip: three presses. Start, set the power, then hit as the bar crosses the green line.",
  "Golf tip: on the green the arrows run downhill; aim above the hole on a slope.",
  "Golf tip: into the wind plays longer; the carry ring shows where a pure shot lands in it.",
  "Golf tip: from the rough or sand, take a club more; the lie chip says how much it costs.",
];

const LAWN = 0.15;

/** A green that grows out of the lawn: an organic, lobed outline (no
 * polygon edge) in three soft steps (fringe, collar, putting surface),
 * a lighter sheen in the middle and, for the putting green, wide mown
 * stripes. Flattened Models balls: the hub's own material. */
function GreenPatch({ x, y, z, rx, rz, seed, fringe, collar, surface, stripes = false }: { x: number; y: number; z: number; rx: number; rz: number; seed: number; fringe: string; collar: string; surface: string; stripes?: boolean }) {
  const lobes = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + seed;
    const k = 0.55 + 0.15 * Math.sin(seed * 7 + i * 2.3);
    return { dx: Math.cos(a) * rx * 0.42, dz: Math.sin(a) * rz * 0.42, sx: rx * k, sz: rz * k };
  });
  const layer = (grow: number, h: number, lift: number, c: string, key: string) => [
    <Ball key={`${key}c`} p={[x, y + lift, z]} s={[rx * 0.78 + grow, h, rz * 0.78 + grow]} c={c} />,
    ...lobes.map((l, i) => <Ball key={`${key}${i}`} p={[x + l.dx, y + lift, z + l.dz]} s={[l.sx + grow, h, l.sz + grow]} c={c} />),
  ];
  return (
    <>
      {layer(0.75, 0.05, -0.02, fringe, "f")}
      {layer(0.35, 0.07, -0.01, collar, "c")}
      {layer(0, 0.09, 0, surface, "s")}
      {stripes &&
        [-0.5, 0, 0.5].map((u, i) => (
          <Ball key={`m${i}`} p={[x + u * rx * 0.9, y + 0.004, z]} s={[rx * 0.2, 0.091, rz * (0.95 - Math.abs(u) * 0.5)]} c={i % 2 ? surface : "#bdf08f"} />
        ))}
      <Ball p={[x - rx * 0.1, y + 0.006, z - rz * 0.1]} s={[rx * 0.45, 0.092, rz * 0.4]} c="#c4f39a" />
    </>
  );
}

function Landscape({ world }: { world: "stanford" | "korea" }) {
  const L = CORNER[world];
  const korea = world === "korea";
  // The drawn lawn sits ~0.15 m above the walk floor: everything rests on it.
  const at = (x: number, z: number) => walkHeightAt(x, z, world) + LAWN;
  const [gx, gz, grx, grz] = L.green;
  const [cupX, cupZ] = L.cup;
  const [bx, bz, brx, brz] = L.bunker;
  const [tx, tz] = L.tee;
  const [f0, f1, fz, fw] = L.fairway;
  const [hx, hz, hrx, hrz] = L.chip;
  const [cx, cz, cr] = L.cart;
  const gy = at(gx, gz);
  const cy = at(cupX, cupZ);
  const ty = at(tx, tz);
  const hy = at(hx, hz);
  const stripes = Math.max(3, Math.round(Math.abs(f1 - f0) / 1.3));
  const flag = useRef<THREE.Group>(null);
  const flag2 = useRef<THREE.Group>(null);
  const putt = useRef<THREE.Group>(null);
  const rolling = useRef({ t: -1, sx: 0, sz: 0, tip: 0 });
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    // Flags in the breeze: a sway and a ripple of their width.
    for (const [f, o] of [
      [flag.current, 0],
      [flag2.current, 1.3],
    ] as const) {
      if (!f) continue;
      f.rotation.y = 0.35 + Math.sin(t * 2.1 + o) * 0.25;
      f.scale.x = 0.85 + Math.sin(t * 5.3 + o) * 0.12;
    }
    // The mini-putt: a ball rolls to the cup, slows and drops in.
    const r = rolling.current,
      b = putt.current;
    if (!b || r.t < 0) return;
    r.t += dt;
    const u = Math.min(1, r.t / 1.6);
    const k = 1 - (1 - u) * (1 - u);
    b.visible = true;
    b.position.set(r.sx + (cupX - r.sx) * k, at(cupX, cupZ) + 0.12 - (u >= 1 ? Math.min(0.12, (r.t - 1.6) * 0.6) : 0), r.sz + (cupZ - r.sz) * k);
    if (u >= 1 && r.t - 1.6 < dt) sound("rim", { gain: 0.5 });
    if (r.t > 2.2) {
      r.t = -1;
      b.visible = false;
      showToast(korea ? "In the hole! Play the Pine Terraces at the pavilion (K)." : "In the hole! Play The Foothills at the pavilion (K).");
    }
  });
  const holeOut = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const r = rolling.current;
    if (r.t >= 0) return;
    // From where the green was clicked (or its far edge), toward the cup.
    r.sx = e.point.x;
    r.sz = e.point.z;
    if (Math.hypot(r.sx - cupX, r.sz - cupZ) < 1) {
      r.sx = gx - grx * 0.7;
      r.sz = gz + grz * 0.3;
    }
    r.t = 0;
    sound("tap", { gain: 0.35 });
  };
  const tip = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const r = rolling.current;
    showToast(TIPS[r.tip++ % TIPS.length]);
  };
  const play = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    useGame.getState().go("golf");
  };
  const grass = korea ? "#4fb83e" : "#5ca946";
  // The fringe: close to the lawn round it, so the green grows out of it.
  const fringe = korea ? "#6aa955" : "#6db34c";
  const surface = korea ? "#b6f57f" : "#a3e47f";
  return (
    <>
      <StaticBatch id={`golf-corner-${world}`}>
        {/* A cart path from the parked cart to the green. */}
        {(() => {
          const [ax, az, ex, ez] = L.path;
          const len = Math.hypot(ex - ax, ez - az);
          return <Box sharp p={[(ax + ex) / 2, at((ax + ex) / 2, (az + ez) / 2) + 0.015, (az + ez) / 2]} s={[1.3, 0.03, len]} r={[0, Math.atan2(ex - ax, ez - az), 0]} c="#d9cdb0" />;
        })()}
        {/* The striped approach, tee box to chipping flag. */}
        {Array.from({ length: stripes * 2 }, (_, i) => {
          // A gently curving, softly edged strip of mown bands.
          const n = stripes * 2,
            u = (i + 0.5) / n;
          const x = f0 + (f1 - f0) * u,
            z = fz + Math.sin(u * Math.PI) * fw * 0.45;
          const w = Math.abs(f1 - f0) / n;
          return <Ball key={i} p={[x, at(x, z) + 0.005, z]} s={[w * 1.05, 0.05, fw * (0.42 + 0.12 * Math.sin(u * Math.PI))]} c={Math.floor(i / 2) % 2 ? "#7fc650" : "#92d662"} />;
        })}
        {/* Chipping green and its flagstick. */}
        <GreenPatch x={hx} y={hy} z={hz} rx={hrx} rz={hrz} seed={3} fringe={fringe} collar={grass} surface={surface} />
        <Cylinder p={[hx + 0.3, hy + 0.075, hz]} s={[0.13, 0.008, 0.13]} c="#1c241b" />
        <Cylinder p={[hx + 0.3, hy + 1.3, hz]} s={[0.04, 2.5, 0.04]} c="#f2efe6" />
        {/* The bunker and its grassy lip. */}
        {/* Two lobes of sand with a soft grassy lip round them. */}
        <Ball p={[bx, at(bx, bz) - 0.02, bz]} s={[brx + 0.35, 0.08, brz + 0.3]} c={grass} />
        <Ball p={[bx - brx * 0.25, at(bx, bz) - 0.005, bz + brz * 0.1]} s={[brx * 0.85, 0.07, brz * 0.9]} c="#efe3c4" />
        <Ball p={[bx + brx * 0.3, at(bx, bz) - 0.005, bz - brz * 0.1]} s={[brx * 0.7, 0.07, brz * 0.8]} c="#f4ead0" />
        {/* Practice balls on the green and a ball on a tee. */}
        {[
          [-0.55, 0.3],
          [-0.3, -0.45],
          [0.1, 0.55],
          [-0.75, -0.1],
        ].map(([u, v], i) => (
          <Ball key={i} p={[gx + u * grx, at(gx + u * grx, gz + v * grz) + 0.13, gz + v * grz]} s={[0.05, 0.05, 0.05]} c="#ffffff" />
        ))}
        {/* The parked cart. */}
        <group position={[cx, at(cx, cz), cz]} rotation={[0, cr, 0]}>
          {[-0.56, 0.56].map((x) => [-0.78, 0.8].map((z) => <Cylinder key={`${x}${z}`} p={[x, 0.22, z]} s={[0.44, 0.16, 0.44]} r={[0, 0, Math.PI / 2]} c="#26282a" />))}
          <Box p={[0, 0.48, 0]} s={[1.18, 0.32, 2.3]} c="#f1efe8" />
          <Box p={[0, 0.82, 0.86]} s={[1.14, 0.42, 0.58]} c="#f1efe8" />
          <Box p={[0, 0.75, -0.12]} s={[1.06, 0.16, 0.56]} c="#3a3f44" />
          <Box p={[0, 1.08, -0.42]} s={[1.06, 0.5, 0.1]} c="#3a3f44" />
          {[-0.52, 0.52].map((x) => [-0.46, 0.62].map((z) => <Cylinder key={`p${x}${z}`} p={[x, 1.45, z]} s={[0.06, 1.1, 0.06]} c="#c9ccd0" />))}
          <Box p={[0, 2.03, 0.08]} s={[1.3, 0.08, 1.7]} c={korea ? "#2f4f7a" : "#2f6b3f"} />
          <Cylinder p={[0.2, 1.05, -0.92]} s={[0.32, 0.85, 0.32]} r={[-0.35, 0, 0]} c={korea ? "#2f4f7a" : "#8c2a24"} />
        </group>
      </StaticBatch>
      {/* Click the green: a mini-putt into the cup. */}
      <group onClick={holeOut}>
        <GreenPatch x={gx} y={gy} z={gz} rx={grx} rz={grz} seed={1} fringe={fringe} collar={grass} surface={surface} stripes />
        <Cylinder p={[cupX, cy + 0.105, cupZ]} s={[0.3, 0.004, 0.3]} c="#ffffff" />
        <Cylinder p={[cupX, cy + 0.108, cupZ]} s={[0.16, 0.004, 0.16]} c="#1c241b" />
        <Cylinder p={[cupX, cy + (korea ? 2.7 : 2), cupZ]} s={[korea ? 0.07 : 0.05, korea ? 5 : 3.6, korea ? 0.07 : 0.05]} c="#f2efe6" />
      </group>
      <group ref={putt} visible={false}>
        <Ball p={[0, 0.05, 0]} s={[0.06, 0.06, 0.06]} c="#ffffff" />
      </group>
      {/* Click the tee box: start a round. */}
      <group onClick={play}>
        <Box p={[tx, ty + 0.06, tz]} s={[1.8, 0.12, 1.8]} c="#86cf55" />
        {[-1, 1].map((sd) => (
          <Box key={sd} p={[tx - 0.4, ty + 0.17, tz + sd * 0.6]} s={[0.24, 0.1, 0.14]} c={korea ? "#4f86cc" : "#c8463a"} />
        ))}
        <Cylinder p={[tx - 0.55, ty + 0.16, tz]} s={[0.02, 0.08, 0.02]} c="#f4f1e8" />
        <Ball p={[tx - 0.55, ty + 0.22, tz]} s={[0.05, 0.05, 0.05]} c="#ffffff" />
      </group>
      {/* Click the bag: a tip. */}
      <group onClick={tip} position={[L.bag[0], at(L.bag[0], L.bag[1]), L.bag[1]]}>
        <Cylinder p={[0, 0.45, 0]} s={[0.3, 0.85, 0.3]} r={[0.12, 0, 0.1]} c={korea ? "#2f4f7a" : "#8c2a24"} />
        {[-0.07, 0.05, 0.1].map((dx, i) => (
          <Cylinder key={i} p={[dx, 1.02, (i - 1) * 0.06]} s={[0.04, 0.4, 0.04]} c="#c9ccd0" />
        ))}
      </group>
      {/* The flags flutter (outside the batch so they can move). */}
      <group ref={flag} position={[cupX, cy + (korea ? 4.75 : 3.5), cupZ]}>
        <Box p={korea ? [0.7, 0, 0] : [0.5, 0, 0]} s={korea ? [1.35, 0.85, 0.03] : [0.95, 0.58, 0.03]} c={korea ? "#ff3322" : "#f0c43c"} sharp />
      </group>
      <group ref={flag2} position={[hx + 0.3, hy + 2.35, hz]}>
        <Box p={[0.32, 0, 0]} s={[0.6, 0.38, 0.03]} c={korea ? "#f0c43c" : "#e04a3a"} sharp />
      </group>
    </>
  );
}
