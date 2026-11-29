/**
 * Reading the green (PLAN_GOLF §4.7): on a grid over the putting surface,
 * short arrows slide downhill at a speed proportional to the slope. White
 * under 2%, amber to 4%, red above: and speed and length carry the same
 * information, so it never relies on colour alone.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { surfaceAt, type HoleField } from "../../core/golf/terrain";
import { ballView } from "./GolfBall";

const CAP = 400;
const dummy = new THREE.Object3D();
type Cell = { x: number; z: number; dx: number; dz: number; slope: number; band: 0 | 1 | 2 };

export function GolfGreenGrid({ field }: { field: HoleField }) {
  const hole = field.hole;
  const cells = useMemo(() => {
    const g = hole.green;
    const area = Math.PI * (g.rx + g.fringe) * (g.rz + g.fringe);
    const step = Math.max(1, Math.sqrt(area / CAP));
    const out: Cell[] = [];
    const r = Math.max(g.rx, g.rz) + g.fringe;
    for (let x = g.x - r; x <= g.x + r; x += step)
      for (let z = g.z - r; z <= g.z + r; z += step) {
        if (out.length >= CAP) break;
        const s = surfaceAt(hole, x, z);
        if (s !== "green" && s !== "fringe") continue;
        const e = 0.3;
        const gx = (field.height(x + e, z) - field.height(x - e, z)) / (2 * e);
        const gz = (field.height(x, z + e) - field.height(x, z - e)) / (2 * e);
        const slope = Math.hypot(gx, gz);
        if (slope < 0.002) continue;
        out.push({ x, z, dx: -gx / slope, dz: -gz / slope, slope, band: slope < 0.02 ? 0 : slope < 0.04 ? 1 : 2 });
      }
    return out;
  }, [hole, field]);
  const geo = useMemo(() => {
    // A flat chevron pointing +z, 1 m long.
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.35, 0, -0.5, 0, 0, 0.5, 0.35, 0, -0.5, -0.12, 0, -0.5, 0, 0, 0.15, 0.12, 0, -0.5], 3));
    g.setIndex([0, 1, 4, 0, 4, 3, 4, 1, 2, 4, 2, 5]);
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  useFrame(({ clock }) => {
    const on = ballView.grid;
    const t = clock.elapsedTime;
    const counts = [0, 0, 0];
    for (const c of cells) {
      const mesh = refs[c.band].current;
      if (!mesh || !on) continue;
      // Slides downhill; one cell length per (0.5 / slope%) seconds.
      const speed = 0.25 + c.slope * 22;
      const ph = (t * speed + (c.x * 0.37 + c.z * 0.61)) % 1;
      const len = 0.35 + Math.min(0.5, c.slope * 9);
      const x = c.x + c.dx * (ph - 0.5) * 0.9,
        z = c.z + c.dz * (ph - 0.5) * 0.9;
      dummy.position.set(x, field.height(x, z) + 0.02, z);
      dummy.rotation.set(0, Math.atan2(c.dx, c.dz), 0);
      const fade = Math.sin(ph * Math.PI);
      dummy.scale.set(len * 0.6 * (0.4 + 0.6 * fade), 1, len * (0.4 + 0.6 * fade));
      dummy.updateMatrix();
      mesh.setMatrixAt(counts[c.band]++, dummy.matrix);
    }
    refs.forEach((r, i) => {
      const m = r.current;
      if (!m) return;
      m.visible = on;
      m.count = counts[i];
      m.instanceMatrix.needsUpdate = true;
    });
  });
  const color = ["#f6f8f2", "#ffc24a", "#ff5a3c"];
  return (
    <group>
      {refs.map((r, i) => (
        <instancedMesh key={i} ref={r} args={[geo, undefined, CAP]} frustumCulled={false} visible={false}>
          <meshBasicMaterial color={color[i]} toneMapped={false} />
        </instancedMesh>
      ))}
    </group>
  );
}
