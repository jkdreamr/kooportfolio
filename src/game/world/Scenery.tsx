import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { onStanfordLand } from "../../shared/stanford-ground";
import {
  forest,
  grassSites,
  koreaForest,
  type GroundFootprint,
} from "../core/scenery";
import { isKoreaGardenWalk, isKoreaLandmarkArea } from "../core/koreaLandmarks";
import { isOnKoreaLand } from "../core/koreaDistrict";
import type { WorldId } from "../core/worlds";
import { NaturalTrees } from "./TreeArt";
import { sculptedMaterial } from "./Surface";
import {
  isStanfordTownSpace,
  isStanfordTreeSite,
} from "../core/stanfordLayout";
import { isHomeLand } from "../core/homeIsland";

type Part = {
  p: [number, number, number];
  s: [number, number, number];
  c: string;
};
const crown = new THREE.IcosahedronGeometry(1, 1);
/** A grass tuft: five thin blades fanning out from one root, in a unit box
 * centred like the old cone (y -0.5..0.5), so a tuft reads as grass and not
 * as a spike. One geometry, one instanced draw, the same material. */
const tuft = (() => {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.513 + 0.4,
      lean = 0.28 + (i % 3) * 0.12,
      h = 0.72 + ((i * 37) % 5) * 0.07;
    const blade = new THREE.ConeGeometry(0.16, h, 3);
    blade.translate(0, h / 2, 0);
    blade.rotateZ(lean);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.12, -0.5, Math.sin(a) * 0.12);
    blades.push(blade);
  }
  const merged = mergeGeometries(blades)!;
  blades.forEach((blade) => blade.dispose());
  return merged;
})();
const matte = sculptedMaterial({ roughness: 0.92 });
function Instances({
  parts,
  geometry,
}: {
  parts: Part[];
  geometry: THREE.BufferGeometry;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!,
      object = new THREE.Object3D(),
      color = new THREE.Color();
    parts.forEach(({ p, s, c }, i) => {
      object.position.set(...p);
      object.scale.set(...s);
      object.rotation.y = i * 1.7;
      object.updateMatrix();
      mesh.setMatrixAt(i, object.matrix);
      mesh.setColorAt(i, color.set(c));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, matte, parts.length]}
      castShadow
      receiveShadow
      dispose={null}
    />
  );
}
const rocks: Part[] = [];
const trees = forest.map(({ x, z, height }, i) => ({
  p: [x, 0, z] as const,
  size: (height + 1.8) / 4.8,
  variant: i % 7,
}));
const koreaTrunks = new Set(koreaForest);
const koreaTrees = trees.filter((_, i) => koreaTrunks.has(forest[i]));
forest.forEach(({ x, z }, i) => {
  if (i % 3 === 0)
    rocks.push({
      p: [x + 1.7, 0.5, z - 0.7],
      s: [1.2, 0.85, 0.9],
      c: i % 2 ? "#8c9380" : "#aaa78c",
    });
});
/** Tuft colours, light enough to read as grass against the lawn, not ink. */
const GREEN_GRASS = ["#6f8f47", "#86a054", "#5f7f3c", "#9aab62"] as const;
const DRY_GRASS = ["#b59d58", "#9c9452", "#c4ad6a", "#7f8a48"] as const;
export function GroundGrass({
  avoid,
  world,
}: {
  avoid: readonly GroundFootprint[];
  world?: WorldId;
}) {
  const parts = useMemo(
    () =>
      grassSites(avoid)
        .filter(({ x, z }) => world !== "home" || isHomeLand(x, z, 1))
        .filter(({ x, z }) => world !== "stanford" || onStanfordLand(x, z, 0.3))
        .map<Part>(({ x, z, variant }) => {
          const h = 0.26 + (variant % 4) * 0.07;
          return {
            p: [x, 0.16 + h / 2, z],
            s: [0.2 + (variant % 3) * 0.04, h, 0.2 + (variant % 2) * 0.05],
            c: (world === "stanford" ? DRY_GRASS : GREEN_GRASS)[variant % 4],
          };
        }),
    [avoid, world],
  );
  return <Instances parts={parts} geometry={tuft} />;
}
const stanfordTrees = trees.filter(({ p }) => isStanfordTreeSite(p[0], p[2]));
const stanfordRocks = rocks.filter(
  ({ p }) =>
    !isStanfordTownSpace(p[0], p[2], 3) && onStanfordLand(p[0], p[2], 2),
);
const outsideLandmarks = ({ p: [x, , z] }: Part) =>
  isOnKoreaLand(x, z, 2.5) &&
  !isKoreaLandmarkArea(x, z, 0.6) &&
  !isKoreaGardenWalk(x, z, 0.6);
const koreaRocks = rocks.filter(outsideLandmarks);

export function Scenery({ world }: { world: WorldId }) {
  const korea = world === "korea";
  // Home's authored trees and colliders live together in HomeGardens.
  if (world === "home") return null;
  return (
    <>
      <NaturalTrees
        trees={
          korea ? koreaTrees : world === "stanford" ? stanfordTrees : trees
        }
      />
      <Instances
        key={`${world}-rocks`}
        parts={
          korea ? koreaRocks : world === "stanford" ? stanfordRocks : rocks
        }
        geometry={crown}
      />
    </>
  );
}
