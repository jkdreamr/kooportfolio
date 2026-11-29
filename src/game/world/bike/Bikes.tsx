import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../core/store";
import type { WorldId } from "../../core/worlds";
import { useWorldActive } from "../../engine/active";
import { bikeParts, KICKSTAND, type BikeTier } from "./bikeModel";
import { BikeLayout, bikeGeometry, bikeMaterial, bikeRoot, writeBike, type BikeMeshes } from "./bikeMeshes";
import { layoutCyclists, poseCyclists } from "./cyclists";
import { bikeRacks } from "./racks";

/**
 * A world's bicycles in three instanced meshes (box, cylinder, torus): the
 * parked racks (written once) and, in Korea, the river cyclists (rewritten
 * each frame, uploaded as one range at the end of each buffer).
 */
export default function Bikes({ world }: { world: WorldId }) {
  const tier: BikeTier = useGame((s) => s.quality) === "high" ? "high" : "low";
  const active = useWorldActive();
  const scene = useMemo(() => {
    const layout = new BikeLayout();
    const { bikes, props } = bikeRacks(world);
    const parked = bikes.map((bike) => ({
      bike,
      slots: layout.bike(bikeParts(bike.variant, tier, bike.colour), bike.stand ? [KICKSTAND] : []),
    }));
    const statics = props.map((part) => layout.add(part));
    const moving = { ...layout.counts };
    const riders = world === "korea" ? layoutCyclists(layout, tier) : [];
    return { layout, parked, statics, moving, riders };
  }, [world, tier]);
  const box = useRef<THREE.InstancedMesh>(null),
    cyl = useRef<THREE.InstancedMesh>(null),
    torus = useRef<THREE.InstancedMesh>(null);
  const meshes = useRef({} as BikeMeshes).current;
  useLayoutEffect(() => {
    meshes.box = box.current!;
    meshes.cyl = cyl.current!;
    meshes.torus = torus.current!;
    scene.layout.paint(meshes);
    const root = new THREE.Matrix4();
    for (const { bike, slots } of scene.parked)
      writeBike(meshes, slots, bikeRoot(bike.x, bike.y, bike.z, bike.heading, bike.roll, 1, root), {
        wheel: 0,
        crank: bike.crank,
        steer: bike.steer,
      });
    for (const s of scene.statics) meshes[s.geo].setMatrixAt(s.index, s.local);
    if (scene.riders.length) poseCyclists(meshes, scene.riders, 0, 0);
    for (const geo of ["box", "cyl", "torus"] as const) {
      meshes[geo].instanceMatrix.needsUpdate = true;
      meshes[geo].computeBoundingSphere();
    }
  }, [scene, meshes]);
  useFrame(({ clock }, delta) => {
    if (!active || !scene.riders.length || !meshes.box) return;
    poseCyclists(meshes, scene.riders, clock.elapsedTime, Math.min(delta, 0.1));
    for (const geo of ["box", "cyl", "torus"] as const) {
      const from = scene.moving[geo],
        count = scene.layout.counts[geo] - from;
      if (count <= 0) continue;
      const matrix = meshes[geo].instanceMatrix;
      matrix.clearUpdateRanges();
      matrix.addUpdateRange(from * 16, count * 16);
      matrix.needsUpdate = true;
    }
  });
  const { counts } = scene.layout;
  // Riders move over a whole lane: no culling for the host with cyclists.
  const cull = scene.riders.length === 0;
  return (
    <group name="bikes">
      <instancedMesh
        key={`box-${world}-${tier}`}
        ref={box}
        args={[bikeGeometry.box, bikeMaterial, Math.max(1, counts.box)]}
        castShadow
        receiveShadow
        frustumCulled={cull}
        dispose={null}
      />
      <instancedMesh
        key={`cyl-${world}-${tier}`}
        ref={cyl}
        args={[bikeGeometry.cyl, bikeMaterial, Math.max(1, counts.cyl)]}
        castShadow
        receiveShadow
        frustumCulled={cull}
        dispose={null}
      />
      <instancedMesh
        key={`torus-${world}-${tier}`}
        ref={torus}
        args={[bikeGeometry.torus[tier], bikeMaterial, Math.max(1, counts.torus)]}
        castShadow
        receiveShadow
        frustumCulled={cull}
        dispose={null}
      />
    </group>
  );
}
