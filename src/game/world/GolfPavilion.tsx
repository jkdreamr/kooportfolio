/**
 * The starter's pavilion on each island (PLAN_GOLF §2.1): four posts, a
 * roof, a golf bag, a flag on a small practice green and a sign. Stanford:
 * sandstone posts under a red tile roof. Korea: dark timber under a curved
 * grey tile roof, with a stone lantern. Models primitives in one static
 * batch (the hub's own material program); its own lazy chunk.
 */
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
    <StaticBatch id={`golf-pavilion-${world}`}>
      <group position={[x, y, z]} rotation={[0, face, 0]}>
        {/* Floor and posts. */}
        <Box p={[0, 0.08, 0]} s={[2.6, 0.16, 1.5]} c={korea ? "#8f8a80" : "#cdb48b"} />
        {[-1.1, 1.1].map((px) =>
          [-0.55, 0.55].map((pz) => <Box key={`${px}${pz}`} p={[px, 1.1, pz]} s={[0.16, 2, 0.16]} c={post} />),
        )}
        {/* Roof: Korea's eaves turn up at the ends. */}
        <Box p={[0, 2.18, 0]} s={[3, 0.18, 1.9]} c={roof} />
        <Box p={[0, 2.42, 0]} s={[2.4, 0.3, 1.3]} c={roof} />
        {korea && (
          <>
            <Box p={[-1.55, 2.3, 0]} s={[0.25, 0.14, 1.95]} r={[0, 0, 0.45]} c={roof} />
            <Box p={[1.55, 2.3, 0]} s={[0.25, 0.14, 1.95]} r={[0, 0, -0.45]} c={roof} />
          </>
        )}
        {/* The bag on a stand, clubs up. */}
        <group position={[-0.7, 0, -0.2]}>
          <Cylinder p={[0, 0.5, 0]} s={[0.26, 0.9, 0.26]} c={korea ? "#2f4f7a" : "#8c2a24"} />
          {[-0.06, 0.05, 0.1].map((dx, i) => (
            <Cylinder key={i} p={[dx, 1.1, (i - 1) * 0.06]} s={[0.04, 0.4, 0.04]} c="#c9ccd0" />
          ))}
        </group>
        <Sign text={korea ? "PINE TERRACES" : "THE FOOTHILLS"} p={[0.3, 1.55, 0.62]} size={[1.6, 0.42]} />
        {/* A practice green with a flag beside the pavilion. */}
        <group position={[2.6, 0, 0.5]}>
          <Cylinder p={[0, 0.03, 0]} s={[1.5, 0.06, 1.5]} c="#6cb453" />
          <Cylinder p={[0, 0.75, 0]} s={[0.025, 1.5, 0.025]} c="#f2efe6" />
          <Box p={[0.2, 1.38, 0]} s={[0.4, 0.24, 0.02]} c="#f0c43c" />
          <Ball p={[-0.4, 0.09, 0.3]} s={[0.05, 0.05, 0.05]} c="#ffffff" />
        </group>
        {korea && (
          <group position={[-2.3, 0, 0.4]}>
            <Box p={[0, 0.2, 0]} s={[0.5, 0.4, 0.5]} c="#9a978f" />
            <Cylinder p={[0, 0.6, 0]} s={[0.16, 0.5, 0.16]} c="#a3a097" />
            <Box p={[0, 1, 0]} s={[0.42, 0.32, 0.42]} c="#8f8c84" />
            <Box p={[0, 1.24, 0]} s={[0.66, 0.12, 0.66]} c="#85827a" />
          </group>
        )}
      </group>
    </StaticBatch>
  );
}
