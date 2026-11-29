import { useWorldActive } from "../engine/active";
import { StaticBatch } from "./StaticBatch";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { daylightClock } from "../core/timeOfDay";
import { sampleDaylight } from "../core/daylight";
import { showTarget } from "../core/fountainShow";
import { WorldSceneryParts, type SceneryPart } from "./WorldSceneryParts";

const parts: SceneryPart[] = [];
/** The bridge crosses the Han north to south: centre x and half width. */
export const KOREA_BRIDGE = { x: 10, half: 3, z0: 20.9, z1: 45.1 } as const;
/** Its piers stand in the river at these z: three spans of about 7. */
export const KOREA_BRIDGE_PIERS = [29.4, 36.6] as const;
const { x: X, half: HALF, z0: Z0, z1: Z1 } = KOREA_BRIDGE;
const MID = (Z0 + Z1) / 2,
  LENGTH = Z1 - Z0;
// Shared contract only; the world builder owns movement/collision implementation.
// The basin either side of the deck (the deck's rails are its edges), and
// the mouth through the east bank up to the lifting bridge.
export const KOREA_WATER_OBSTACLES = [
  [(-12 + X - HALF) / 2, 33, (X - HALF + 12) / 2, 11],
  [(62 + X + HALF) / 2, 33, (62 - X - HALF) / 2, 11],
  [65.1, 41, 3.1, 3],
] as const;
function part(
  p: [number, number, number],
  s: [number, number, number],
  c: string,
) {
  parts.push({ p, s, c });
}
// A low girder bridge on two piers (Jamsugyo's level): water on both sides
// and under every span. The walk is setts with a red cycle lane.
part([X, -0.03, MID], [HALF * 2, 0.5, LENGTH], "#a5aaa0");
part([X, 0.226, MID], [HALF * 2 - 0.9, 0.02, LENGTH], "#b5b0a1");
part([X, 0.238, MID], [1.5, 0.012, LENGTH], "#a27d72");
for (let z = Z0 + 1; z < Z1; z += 2) part([X, 0.246, z], [0.06, 0.008, 0.8], "#d9ceac");
for (const side of [-1, 1]) {
  const x = X + side * (HALF - 0.2);
  part([x, 0.3, MID], [0.4, 0.18, LENGTH], "#c7c3af");
  part([x, 1.2, MID], [0.12, 0.12, LENGTH], "#718781");
  part([x, 0.75, MID], [0.065, 0.065, LENGTH], "#718781");
  for (let z = Z0 + 0.15; z <= Z1; z += 1.86) part([x, 0.76, z], [0.09, 1, 0.09], "#81938a");
  // The fountain's supply pipe under the rail, and a girder under the deck.
  part([X + side * (HALF + 0.08), 0.42, 33], [0.14, 0.14, 20.6], "#5f7772");
  part([X + side * (HALF - 1), -0.5, 33], [0.5, 0.5, 22.4], "#959d92");
  for (const z of [25.2, 33, 40.8]) {
    part([x, 1.9, z], [0.09, 2.9, 0.09], "#6e817b");
    part([x - side * 0.4, 3.32, z], [0.9, 0.08, 0.09], "#7f938a");
    part([x - side * 0.8, 3.26, z], [0.4, 0.1, 0.2], "#c2c6ab");
  }
}
for (const z of KOREA_BRIDGE_PIERS) {
  part([X, -1.55, z], [HALF * 2 - 1.4, 2.2, 0.95], "#939e93");
  part([X, -0.5, z], [HALF * 2 - 0.6, 0.36, 1.35], "#b0b7a8");
  part([X, -2.55, z], [HALF * 2 - 0.6, 0.4, 1.7], "#7b8b81");
}

/** One jet in its own frame: leaves the rail at the origin and arcs out
 * along +z to the water. The instances turn it east or west. */
const JET_REACH = 8.5;
function jetGeometry() {
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const y = 0.5 + 2.5 * t - 5.26 * t * t;
    const z = t * JET_REACH;
    const width = 0.027 + t * 0.085;
    vertices.push(-width, y, z, width, y, z);
    if (i < 16)
      indices.push(
        i * 2,
        i * 2 + 1,
        i * 2 + 2,
        i * 2 + 1,
        i * 2 + 3,
        i * 2 + 2,
      );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const jet = jetGeometry();
/** Jets along both rails: [z, side]. The east side stops short of the
 * ferry's lane and its turning circle. */
const JETS: [number, number][] = [];
for (let z = 23.4; z < 42.8; z += 0.7) {
  JETS.push([z, -1]);
  if (z < 36.4) JETS.push([z, 1]);
}

function RainbowFountains() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uNight: { value: 0 }, uShow: { value: 0 } }),
    [],
  );
  useLayoutEffect(() => {
    const object = new THREE.Object3D();
    const color = new THREE.Color();
    JETS.forEach(([z, side], i) => {
      object.position.set(X + side * (HALF + 0.08), 0, z);
      object.rotation.y = (side * Math.PI) / 2;
      object.updateMatrix();
      ref.current!.setMatrixAt(i, object.matrix);
      ref.current!.setColorAt(
        i,
        color.setHSL(0.02 + ((z - 23.4) / 19.4) * 0.78, 0.9, 0.43),
      );
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor)
      ref.current!.instanceColor.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, []);
  const worldActive = useWorldActive();
  useFrame(({ clock }, delta) => {
    if (!worldActive) return;
    const shader = material.current?.userData.fountainShader as
      | { uniforms: typeof uniforms }
      | undefined;
    if (shader) {
      const night = sampleDaylight(daylightClock.hour).night;
      shader.uniforms.uTime.value = clock.elapsedTime;
      shader.uniforms.uNight.value = night;
      // The show swells in and settles out over about a second.
      const show = shader.uniforms.uShow;
      show.value += (showTarget(clock.elapsedTime, night) - show.value) * Math.min(1, delta * 1.6);
    }
  });
  return (
    <instancedMesh ref={ref} args={[jet, undefined, JETS.length]} frustumCulled={false}>
      <meshStandardMaterial
        ref={material}
        color="#c4e5df"
        transparent
        opacity={0.72}
        depthWrite={false}
        roughness={0.3}
        metalness={0.05}
        side={THREE.DoubleSide}
        onBeforeCompile={(shader) => {
          Object.assign(shader.uniforms, uniforms);
          material.current!.userData.fountainShader = shader;
          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              "#include <common>\nuniform float uTime; uniform float uShow; varying float vJetHeight;",
            )
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
        float spread = position.z / ${JET_REACH.toFixed(1)};
        transformed.z += sin(uTime * .8 + instanceMatrix[3].z * .11) * spread * .4;
        float wave = .5 + .5 * sin(uTime * 2.3 - instanceMatrix[3].z * .32);
        float reach = uShow * (wave * 1.25 - .35);
        transformed.z += spread * ${JET_REACH.toFixed(1)} * reach * .35;
        transformed.y += sin(spread * 3.14159) * reach * 1.6;
        vJetHeight = spread;`,
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              "#include <common>",
              "#include <common>\nuniform float uNight; uniform float uTime; uniform float uShow; varying float vJetHeight;",
            )
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
        float lit = max(uNight, uShow * .85);
        vec3 cycle = clamp(abs(fract(uTime * .1 + vJetHeight * .35 + vec3(0.0, .6667, .3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        diffuseColor.rgb = mix(vec3(.64,.80,.79), mix(diffuseColor.rgb, cycle, uShow * .45), lit);
        diffuseColor.a *= .68 + .28 * sin(vJetHeight * 68.0 - uTime * (6.0 + uShow * 4.0));`,
            )
            .replace(
              "#include <emissivemap_fragment>",
              "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (uNight * 1.8 + uShow * .35 * (1.0 - uNight));",
            );
        }}
      />
    </instancedMesh>
  );
}

/** Banpo-inspired crossing, bank to bank (KOREA_BRIDGE): walk deck y=.24,
 * the rainbow fountain along both rails. */
export function HanRiverBridge() {
  return (
    <StaticBatch id="HanRiverBridge">
      <group name="han-river-banpo-bridge">
        <WorldSceneryParts parts={parts} />
        <RainbowFountains />
      </group>
    </StaticBatch>
  );
}
