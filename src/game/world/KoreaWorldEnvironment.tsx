import * as THREE from "three";
import { waterMaterial } from "./GlossKit";
import { attachReflection } from "./env/reflection";
import { KOREA_LANDMARKS } from "../core/koreaLandmarks";
import { HanRiverBridge, KOREA_BRIDGE } from "./HanRiverBridge";
import { KoreaHistoricLandmarks } from "./KoreaHistoricLandmarks";
import { NamsanTower } from "./NamsanTower";
import { KoreaPublicGrounds, KOREA_PUBLIC_TREES } from "./KoreaPublicGrounds";
import { NaturalTrees, type TreePlacement } from "./TreeArt";
import { KOREA_SIGHT_PAVING } from "../core/koreaSights";
import { KoreaSights } from "./korea/KoreaSights";
import { WorldSceneryParts, type SceneryPart } from "./WorldSceneryParts";
import {
  KoreaRiversideLife,
  KOREA_ACTIVITY_OBSTACLES,
} from "./CommunityScenery";

const paving: SceneryPart[] = [],
  park: SceneryPart[] = [];
const trees: TreePlacement[] = [];
export const KOREA_PARK_TREES: readonly TreePlacement[] = trees;
function slab(x: number, z: number, sx: number, sz: number, c = "#aaa99e") {
  paving.push({ p: [x, 0.188, z], s: [sx, 0.04, sz], c, shape: "block" });
}
const cityBlocks = [
  [-39.5, -14.4, 18, 10.4, "#bfb196"],
  [-16, -18.5, 27, 13.2, "#c9bfac"],
  [9, -18.5, 18, 13.2, "#c3bfb1"],
  [32, -18.5, 33.5, 12.8, "#c6b599"],
] as const;
for (const [x, z, width, depth, color] of cityBlocks) {
  paving.push({
    p: [x, 0.169, z],
    s: [width, 0.035, depth],
    c: color,
    shape: "block",
  });
}
// No paths over water: connect the office/booth to continuous bank promenades.
slab(0, 0, 13, 15, "#a8aaa2");
slab(0, -10.95, 4, 6.9, "#b3ab97");
slab(9, 1, 18, 3.4);
slab(11.5, 10, 27, 3.4);
const [towerX, towerZ] = KOREA_LANDMARKS.namsan.origin;
slab(towerX, towerZ, 5.2, 5.2, "#b8b5a8");
// The garden walks, the main street, the riverside streets and the bank
// promenades are roads (env/roads.ts, drawn by env/Roads.tsx). The red
// cycle lanes beside the bank roads stay paving.
slab(25, 15.8, 79, 1.9, "#a27d72");
slab(18, 50, 68, 1.9, "#a27d72");
// The bank lane skirts the terminal to connect the bridge and departures.
slab(67.5, 34, 7, 2.4);
for (let x = -13; x < 63; x += 2) {
  paving.push({
    p: [x, 0.216, 15.8],
    s: [0.8, 0.012, 0.06],
    c: "#d9ceac",
    shape: "block",
  });
  if (x < 43)
    paving.push({
      p: [x, 0.216, 50],
      s: [0.8, 0.012, 0.06],
      c: "#d9ceac",
      shape: "block",
    });
}
for (let x = -6; x < 7; x += 1.6)
  for (let z = -7; z < 8; z += 1.6)
    paving.push({
      p: [x, 0.212, z],
      s: [1.55, 0.012, 1.55],
      c: Math.round(x * 10 + z * 10) % 3 ? "#b9b9ad" : "#aeb1a7",
      shape: "block",
    });
for (const z of [21.55, 44.45]) slab(25, z, 74.8, 0.55, "#cbc7b7");
// Bridgeheads: the street and the south promenade meet the deck.
slab(KOREA_BRIDGE.x, 20.6, KOREA_BRIDGE.half * 2, 0.9);
slab(KOREA_BRIDGE.x, 45.2, KOREA_BRIDGE.half * 2, 0.5);

/** Paved ground (x, z, width, depth): the environment keeps grass off it. */
export const KOREA_PAVING_FOOTPRINTS: readonly (readonly [
  number,
  number,
  number,
  number,
])[] = [
  ...paving
    .filter(({ s }) => s[0] * s[2] > 0.5)
    .map(({ p, s }) => [p[0], p[2], s[0], s[2]] as const),
  ...KOREA_SIGHT_PAVING,
];

const benchFootprints: readonly (readonly [number, number, number, number])[] =
  [
    [-5, 53.5, 1.7, 0.55],
    [13, 53.5, 1.7, 0.55],
    [31, 53.5, 1.7, 0.55],
  ];
export const KOREA_PARK_OBSTACLES = [
  ...benchFootprints,
  ...KOREA_ACTIVITY_OBSTACLES,
  ...KOREA_PUBLIC_TREES.map(({ p: [x, , z] }) => [x, z, 0.4, 0.4] as const),
] as const;
for (const [x, z] of benchFootprints) {
  for (const dx of [-1.2, 1.2])
    park.push({
      p: [x + dx, 0.55, z],
      s: [0.14, 0.85, 0.7],
      c: "#627870",
      shape: "block",
    });
  for (let j = 0; j < 4; j++)
    park.push({
      p: [x, 0.92, z - 0.3 + j * 0.2],
      s: [3.2, 0.12, 0.15],
      c: "#a68c64",
      shape: "block",
    });
  for (let j = 0; j < 3; j++)
    park.push({
      p: [x, 1.2 + j * 0.18, z + 0.43],
      s: [3.2, 0.13, 0.12],
      c: "#a68c64",
      shape: "block",
    });
}
for (let i = 0; i < 8; i++) {
  const x = -5 + i * 5.7;
  const z = 55.8;
  trees.push({ p: [x, 0, z], size: 0.85 + (i % 3) * 0.08, variant: 2 });
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4 + i;
    park.push({
      p: [x + Math.cos(a), 0.48, z + Math.sin(a)],
      s: [0.055, 0.7, 0.11],
      r: [0.3 * Math.cos(a), a, 0.3 * Math.sin(a)],
      c: "#8a9965",
      shape: "block",
    });
    park.push({
      p: [x + Math.cos(a), 0.8, z + Math.sin(a)],
      s: [0.09, 0.25, 0.09],
      c: "#b8aa7e",
      shape: "column",
    });
  }
}

// The Han: broad slow ripples, foam along both embankments and, after dark,
// the bridge's rainbow lights smeared across the water either side of it.
const riverGeometry = new THREE.PlaneGeometry(74, 22);
/** Exported for the idle prewarm (engine/prewarm.ts, travel arrivals). */
export const riverMaterial = waterMaterial({
  color: "#3b7f99",
  deep: "#1b4a66",
  shallow: "#7db3ac",
  bank: "#6f7a68",
  shore: "band",
  scale: 1.7,
  flow: [0.42, 0.12],
  foam: 0.8,
});
{
  const water = riverMaterial.onBeforeCompile;
  riverMaterial.onBeforeCompile = (shader, renderer) => {
    water.call(riverMaterial, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
        // The bridge's rainbow lights, smeared where its jets land either side
        // (the east jets stop short of the ferry's lane).
        float bridgeSide = vWaterUv.x - ${((KOREA_BRIDGE.x + 12) / 74).toFixed(4)};
        float bridgeGlow = exp(-pow((abs(bridgeSide) - .122) * 37.0, 2.0)) * (.6 + .4 * sin(vWaterUv.x * 1144.0 + vWaterUv.y * 8.0 - uGlossTime))
          * mix(1.0, smoothstep(.28, .38, vWaterUv.y), step(0.0, bridgeSide));
        vec3 bridgeRainbow = .5 + .5 * cos(6.28318 * (vWaterUv.y * .78 + vec3(0.0,.33,.67)));
        totalEmissiveRadiance += bridgeRainbow * bridgeGlow * uGlossNight * .25;`,
    );
  };
  riverMaterial.customProgramCacheKey = () => "gloss-water-han-v3";
}
function HangangWater() {
  return (
    <mesh
      ref={(mesh: THREE.Mesh | null) => void (mesh && attachReflection(mesh))}
      geometry={riverGeometry}
      material={riverMaterial}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[25, -2.3, 33]}
      receiveShadow
      dispose={null}
    />
  );
}

/** Additive district. Mount KoreaRiverGround in place of the shared terrain. */
export function KoreaWorldEnvironment({
  onVisitLandmark,
}: {
  onVisitLandmark: (x: number, z: number) => void;
}) {
  return (
    <group name="korea-environment">
      <KoreaPublicGrounds onVisit={onVisitLandmark} />
      <WorldSceneryParts parts={paving} />
      <WorldSceneryParts parts={park} />
      <NaturalTrees trees={trees} />
      <NamsanTower onVisit={onVisitLandmark} />
      <KoreaHistoricLandmarks onVisit={onVisitLandmark} />
      <HangangWater />
      <HanRiverBridge />
      <KoreaRiversideLife />
      <KoreaSights />
    </group>
  );
}
