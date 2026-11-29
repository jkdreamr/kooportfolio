import { Box, Cylinder, Bench, Flowers, Ring } from "../world/Models";
import { COGNITION_OFFICE_WALL } from "../core/houseRooms";
import {
  CognitionDeskBadge,
  CognitionPlaque,
  CognitionScreen,
} from "./CognitionWordmark";

/** The Korea Cognition office's own furniture (the gym lives in scenes/gym). */
export function CognitionFurnishings() {
  const wall = COGNITION_OFFICE_WALL;
  return (
    <group>
      <Box
        p={[wall.x, 2, wall.z]}
        s={[wall.width, 3.9, wall.depth]}
        c="#536675"
      />
      <Box
        p={[wall.x, 3.92, wall.z]}
        s={[wall.width + 0.03, 0.16, wall.depth + 0.03]}
        c="#435668"
      />
      <Box
        p={[wall.x, 0.24, wall.z]}
        s={[wall.width + 0.03, 0.36, wall.depth + 0.08]}
        c="#354453"
      />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          p={[wall.x + side * (wall.width / 2 - 0.12), 1.99, wall.z]}
          s={[0.24, 3.87, wall.depth + 0.06]}
          c="#435668"
        />
      ))}
      <CognitionPlaque
        p={[wall.x, 3.05, wall.z + wall.depth / 2 + 0.06]}
        size={[6.35, 1.35]}
      />
      <Box p={[0, 0.08, -1.8]} s={[7.4, 0.08, 5.2]} c="#3c5f56" />
      {[-2.05, 2.05].map((x) => (
        <group key={x} position={[wall.x + x, 0, wall.z + 1.55]}>
          <Box p={[0, 1.25, 0]} s={[3.55, 0.2, 1.65]} c="#b59b6b" />
          {[-1.15, 1.15].map((leg) => (
            <Box key={leg} p={[leg, 0.6, 0]} s={[0.15, 1.2, 1.1]} c="#3c4e48" />
          ))}
          <Box p={[0, 1.39, -0.31]} s={[1.13, 0.1, 0.54]} c="#435668" />
          <Box p={[0, 1.62, -0.36]} s={[0.2, 0.42, 0.16]} c="#435668" />
          <Box p={[0, 2.38, -0.36]} s={[2.65, 1.24, 0.17]} c="#182630" />
          <CognitionScreen p={[0, 2.38, -0.268]} size={[2.39, 0.99]} />
          <Box p={[0, 1.38, 0.38]} s={[1.18, 0.06, 0.36]} c="#435668" />
          <CognitionDeskBadge p={[1.15, 1.35, 0.51]} size={[0.72, 0.2]} />
          <Bench p={[0, 0, 1.1]} />
        </group>
      ))}
      <Box p={[-4.9, 1.6, -0.1]} s={[0.4, 3.2, 4.1]} c="#456a53" />
      {[0.7, 1.5, 2.3].map((y) => (
        <Box key={y} p={[-4.58, y, -0.1]} s={[0.6, 0.1, 3.7]} c="#b79c6c" />
      ))}
      <Flowers p={[-4.4, 2.4, -0.5]} />
      <Flowers p={[4.4, 0, -4.5]} />
      <Ring p={[0, 0.16, -1.8]} radius={1.1} c="#c8b575" />
      <Cylinder p={[3.8, 0.7, 0.9]} s={[0.55, 1.4, 0.55]} c="#aa8e61" />
      <Cylinder p={[3.8, 1.5, 0.9]} s={[0.6, 0.2, 0.6]} c="#c6c8ae" />
    </group>
  );
}
