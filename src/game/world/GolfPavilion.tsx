/**
 * The starter's pavilion on each island (PLAN_GOLF §2.1): four posts, a
 * roof, a golf bag, a flag on a small practice green and a sign. Stanford:
 * sandstone posts under a red tile roof. Korea: dark timber under a curved
 * grey tile roof, with a stone lantern. Models primitives in one static
 * batch (the hub's own material program); its own lazy chunk. Around it,
 * a little golf landscape that reads from the village view: a putting
 * green with a fluttering flag, a bunker, a striped practice tee with
 * markers and a ball on a tee, a cart parked beside the pavilion (inside
 * its walk solid) and a GOLF board on the roof. The flat pieces are
 * walkable; only the pavilion and the cart are solid.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { Box, Cylinder, Ball, Sign } from "./Models";
import { StaticBatch } from "./StaticBatch";
import { GOLF_SITES } from "../core/golfSites";
import { walkHeightAt } from "../core/world";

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

/** World-space layout of each island's golf corner (walkable ground). */
const CORNER = {
  stanford: {
    green: [21.6, 72.4, 3.0, 2.1],
    bunker: [24.9, 70.3, 1.3, 0.85],
    tee: [6.5, 72.6, 7, 2.2],
    cart: [16.35, 70.5, Math.PI],
  },
  korea: {
    green: [-35.2, -36.2, 1.7, 1.3],
    bunker: [-32.4, -34.9, 0.9, 0.6],
    tee: [-28.6, -28.4, 4.6, 1.7],
    cart: [-34.3, -38.9, -Math.PI / 2],
  },
} as const;

function Landscape({ world }: { world: "stanford" | "korea" }) {
  const L = CORNER[world];
  const korea = world === "korea";
  const at = (x: number, z: number) => walkHeightAt(x, z, world);
  const [gx, gz, grx, grz] = L.green;
  const [bx, bz, brx, brz] = L.bunker;
  const [tx, tz, tw, td] = L.tee;
  const [cx, cz, cr] = L.cart;
  const gy = at(gx, gz);
  const ty = at(tx, tz);
  const n = Math.round(tw / 1.15);
  const flag = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const f = flag.current;
    if (!f) return;
    const t = clock.elapsedTime;
    // A flag in the breeze: a sway and a ripple of its width.
    f.rotation.y = 0.35 + Math.sin(t * 2.1) * 0.25;
    f.scale.x = 0.85 + Math.sin(t * 5.3) * 0.12;
  });
  return (
    <>
      <StaticBatch id={`golf-corner-${world}`}>
        {/* Putting green: collar, surface, cup. */}
        <Cylinder
          p={[gx, gy + 0.02, gz]}
          s={[grx * 2 + 0.6, 0.04, grz * 2 + 0.6]}
          c={korea ? "#5aa547" : "#5ca946"}
        />
        <Cylinder
          p={[gx, gy + 0.045, gz]}
          s={[grx * 2, 0.04, grz * 2]}
          c={korea ? "#86d668" : "#8bdb68"}
        />
        <Cylinder
          p={[gx + grx * 0.35, gy + 0.07, gz - grz * 0.2]}
          s={[0.14, 0.01, 0.14]}
          c="#2c3a2c"
        />
        <Cylinder
          p={[gx + grx * 0.35, gy + 0.95, gz - grz * 0.2]}
          s={[0.03, 1.8, 0.03]}
          c="#f2efe6"
        />
        <Ball
          p={[gx - grx * 0.4, gy + 0.1, gz + grz * 0.3]}
          s={[0.05, 0.05, 0.05]}
          c="#ffffff"
        />
        {/* A bunker with its grass lip. */}
        <Cylinder
          p={[bx, at(bx, bz) + 0.02, bz]}
          s={[brx * 2 + 0.4, 0.04, brz * 2 + 0.4]}
          c="#57903a"
        />
        <Cylinder
          p={[bx, at(bx, bz) + 0.04, bz]}
          s={[brx * 2, 0.04, brz * 2]}
          c="#f4ead0"
        />
        {/* A striped practice tee: mown bands, markers, a ball on a peg. */}
        {Array.from({ length: n }, (_, i) => (
          <Box
            key={i}
            sharp
            p={[tx - tw / 2 + (i + 0.5) * (tw / n), ty + 0.02, tz]}
            s={[tw / n, 0.04, td]}
            c={i % 2 ? "#73bd47" : "#86cf55"}
          />
        ))}
        {[-1, 1].map((sd) => (
          <Box
            key={sd}
            p={[tx + tw * 0.32, ty + 0.09, tz + sd * td * 0.32]}
            s={[0.24, 0.1, 0.14]}
            c={korea ? "#4f86cc" : "#c8463a"}
          />
        ))}
        <Cylinder
          p={[tx + tw * 0.38, ty + 0.07, tz]}
          s={[0.02, 0.08, 0.02]}
          c="#f4f1e8"
        />
        <Ball
          p={[tx + tw * 0.38, ty + 0.13, tz]}
          s={[0.045, 0.045, 0.045]}
          c="#ffffff"
        />
        {/* The parked cart. */}
        <group position={[cx, at(cx, cz), cz]} rotation={[0, cr, 0]}>
          {[-0.56, 0.56].map((x) =>
            [-0.78, 0.8].map((z) => (
              <Cylinder
                key={`${x}${z}`}
                p={[x, 0.22, z]}
                s={[0.44, 0.16, 0.44]}
                r={[0, 0, Math.PI / 2]}
                c="#26282a"
              />
            )),
          )}
          <Box p={[0, 0.48, 0]} s={[1.18, 0.32, 2.3]} c="#f1efe8" />
          <Box p={[0, 0.82, 0.86]} s={[1.14, 0.42, 0.58]} c="#f1efe8" />
          <Box p={[0, 0.75, -0.12]} s={[1.06, 0.16, 0.56]} c="#3a3f44" />
          <Box p={[0, 1.08, -0.42]} s={[1.06, 0.5, 0.1]} c="#3a3f44" />
          {[-0.52, 0.52].map((x) =>
            [-0.46, 0.62].map((z) => (
              <Cylinder
                key={`p${x}${z}`}
                p={[x, 1.45, z]}
                s={[0.06, 1.1, 0.06]}
                c="#c9ccd0"
              />
            )),
          )}
          <Box
            p={[0, 2.03, 0.08]}
            s={[1.3, 0.08, 1.7]}
            c={korea ? "#2f4f7a" : "#2f6b3f"}
          />
          <Cylinder
            p={[0.2, 1.05, -0.92]}
            s={[0.32, 0.85, 0.32]}
            r={[-0.35, 0, 0]}
            c={korea ? "#2f4f7a" : "#8c2a24"}
          />
        </group>
      </StaticBatch>
      {/* The flag flutters (outside the batch so it can move). */}
      <group ref={flag} position={[gx + grx * 0.35, gy + 1.68, gz - grz * 0.2]}>
        <Box
          p={[0.26, 0, 0]}
          s={[0.5, 0.3, 0.02]}
          c={korea ? "#e04a3a" : "#f0c43c"}
          sharp
        />
      </group>
    </>
  );
}
