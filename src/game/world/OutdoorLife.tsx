import { lazy, Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { gameInputEnabled, useStage } from "../../stage/contract";
import { exposeQa } from "../../stage/qa";
import { cue } from "../core/audio/cues";
import { sampleDaylight } from "../core/daylight";
import { useGameMode } from "../core/gameMode";
import {
  activate,
  clearFocus,
  registerInteractables,
  updateFocus,
  type Interactable,
} from "../core/interactables";
import { indoorSeats, outdoorSeats, seatBeat, standSpot } from "../core/seatPlaces";
import { roomFurnitureSolids } from "../scenes/roomFurniture";
import {
  playerSeat,
  seatedRootY,
  sitOn,
  type Seat,
} from "../core/seats";
import { runtime, useGame } from "../core/store";
import { daylightClock } from "../core/timeOfDay";
import { inFurniture, setRoomExtraSolids } from "../core/houseRooms";
import { roomFor } from "../core/room";
import type { WorldId } from "../core/worlds";
import { useWorldActive } from "../engine/active";
import { FountainWater } from "./Fountain";
import { Ball, Bench, Box, Cylinder, Flowers } from "./Models";
import { GlazedPanel } from "./GlazedPanel";
import { StargazingHill } from "./StargazingHill";
import { hillCentre } from "../core/walkSurfaces";
import { installWalkFloors } from "../core/walkFloors";
// The hill's stairs and summit and the raised decks walk with their art.
installWalkFloors();
import { StaticBatch } from "./StaticBatch";
import {
  PartBatch,
  SHAPES,
  partMaterial,
  shapeGeometries,
} from "./character/parts";
import type { FountainSpec } from "../core/fountain";

/** Parked bikes and the river cyclists (their own chunk: art only). */
const Bikes = lazy(() => import("./bike/Bikes"));

/**
 * Outdoor life the visitor can use: sit on any bench or picnic table, and,
 * in Home's fountain garden, running water, bees and butterflies over the
 * pots, birds at a bird bath, and small things to do (smell or pick a
 * flower, toss a coin for a wish, water the pots, top up the bird bath).
 *
 * Everything that moves is one PartBatch on the wildlife's shared part
 * material (its program is already linked by the menagerie), posed on the
 * CPU each frame without allocation; the water is the shared fountain.
 */

/** Hub's Garden at Home's origin: the mushroom fountain's water, as drawn
 * (basin water r 1.35 at y .61; cap r .5 around y 1.4). */
const GARDEN_FOUNTAIN: FountainSpec = {
  basinY: 0.6,
  basinRadius: 1.3,
  bowlY: 1.36,
  bowlRadius: 0.46,
  jets: 8,
  jetAngle: Math.PI / 8,
  landRadius: 1.05,
  jetApex: 0.1,
  plumeHeight: 0.55,
};
/** The flower pots ring the basin (Hub's Garden, level 3: twelve pots). */
const POT_RING = 2.05;
const POTS = 12;
const potAt = (i: number): [number, number] => [
  Math.sin((i * Math.PI) / 6) * POT_RING,
  Math.cos((i * Math.PI) / 6) * POT_RING,
];
export const GARDEN_BIRD_BATH = [-3.4, -1.7] as const;
export const GARDEN_WATERING_CAN = [1.5, -2.95] as const;

/** Moments the garden animates (seconds on the frame clock, −1 = never). */
const fx = { coin: -1, water: -1, pick: -1, pickPot: 0, bath: -1, smell: -1 };

const say = (notice: string) => useGame.setState({ notice });
const night = () => sampleDaylight(daylightClock.hour).night > 0.5;

const WISHES = [
  "Plink. You make a wish and keep it to yourself.",
  "The coin flickers down to the others. Wish made.",
  "A wish for good weather, and maybe a snack.",
];
const SMELLS = [
  "Marigolds: warm, a little peppery.",
  "Sweet, like honey in the sun.",
  "The poppies smell green and fresh.",
];

function seatItem(
  world: WorldId,
  seat: Seat,
  room = `outdoor:${world}`,
  free?: (x: number, z: number) => boolean,
): Interactable {
  return {
    id: seat.id,
    room,
    x: seat.x,
    z: seat.z,
    y: seat.top + 0.9,
    reach: 1.7,
    label: seat.label,
    verb: () => (playerSeat.seat === seat ? "Stand up" : "Sit"),
    discover: false,
    kind: "sit",
    use: () => {
      if (playerSeat.seat === seat) {
        [runtime.x, runtime.z] = standSpot(seat, world, free);
        playerSeat.seat = null;
        return;
      }
      runtime.path = [];
      runtime.target = null;
      sitOn(seat, () => standSpot(seat, world, free));
      cue("rustle");
    },
  };
}

/** Walking up to the basin (facing it, close by) offers the coin; along the
 * ring of pots, the flowers. */
function facingFountain() {
  const d = Math.hypot(runtime.x, runtime.z);
  if (d > 3 || d < 0.01) return false;
  return (-runtime.x * Math.sin(runtime.heading) - runtime.z * Math.cos(runtime.heading)) / d > 0.7;
}

function gardenItems(clock: { t: number }): Interactable[] {
  const room = "outdoor:home";
  let wish = 0,
    smell = 0;
  const nearestPot = (): readonly [number, number] => {
    let best = 0,
      bestD = Infinity;
    for (let i = 0; i < POTS; i++) {
      const [x, z] = potAt(i);
      const d = Math.hypot(x - runtime.x, z - runtime.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    fx.pickPot = best;
    return potAt(best);
  };
  return [
    {
      id: "fountain-coin",
      room,
      x: 0,
      z: 0,
      y: 1.9,
      reach: 2.6,
      label: "Fountain",
      verb: "Toss a coin",
      discover: false,
      enabled: facingFountain,
      use: () => {
        fx.coin = clock.t;
        cue("splash", { gain: 0.6 });
        say(WISHES[wish++ % WISHES.length]);
      },
    },
    {
      id: "flowers",
      room,
      x: 0,
      z: 0,
      y: 1.2,
      reach: 1.25,
      label: "Flower pot",
      verb: () => (fx.smell >= 0 && clock.t - fx.smell < 6 ? "Pick one" : "Smell"),
      discover: false,
      enabled: () => !facingFountain(),
      position: nearestPot,
      use: () => {
        if (fx.smell >= 0 && clock.t - fx.smell < 6) {
          fx.pick = clock.t;
          fx.smell = -1;
          cue("rustle");
          say("You pick one and tuck it behind your ear.");
          return;
        }
        fx.smell = clock.t;
        say(SMELLS[smell++ % SMELLS.length]);
      },
    },
    {
      id: "watering-can",
      room,
      x: GARDEN_WATERING_CAN[0],
      z: GARDEN_WATERING_CAN[1],
      y: 1,
      reach: 1.6,
      label: "Watering can",
      verb: "Water the flowers",
      discover: false,
      use: () => {
        fx.water = clock.t;
        cue("splash", { gain: 0.35 });
        say("The pots drink it up. The bees come straight over.");
      },
    },
    {
      id: "bird-bath",
      room,
      x: GARDEN_BIRD_BATH[0],
      z: GARDEN_BIRD_BATH[1],
      y: 1.3,
      reach: 1.7,
      label: "Bird bath",
      verb: "Top it up",
      discover: false,
      use: () => {
        fx.bath = clock.t;
        cue("flutter");
        say("Fresh water. The sparrows hop back in for a splash.");
      },
    },
  ];
}

/** The garden's static pieces: the bird bath and a watering can. */
function GardenProps() {
  const [bx, bz] = GARDEN_BIRD_BATH,
    [cx, cz] = GARDEN_WATERING_CAN;
  return (
    <StaticBatch id="garden-life-props">
      <group position={[bx, 0.1, bz]}>
        <Cylinder p={[0, 0.06, 0]} s={[0.36, 0.12, 0.36]} c="#a8a28f" />
        <Cylinder p={[0, 0.5, 0]} s={[0.12, 0.8, 0.12]} c="#b9b29d" />
        <Cylinder p={[0, 0.95, 0]} s={[0.55, 0.12, 0.55]} c="#c4bda7" />
        <Cylinder p={[0, 1.02, 0]} s={[0.46, 0.04, 0.46]} c="#7fb4b3" />
      </group>
      <group position={[cx, 0.1, cz]} rotation={[0, -0.6, 0]}>
        <Cylinder p={[0, 0.2, 0]} s={[0.17, 0.36, 0.17]} c="#5f8a74" />
        <Box p={[0.24, 0.27, 0]} s={[0.36, 0.05, 0.05]} r={[0, 0, 0.7]} c="#5f8a74" />
        <Box p={[-0.02, 0.43, 0]} s={[0.05, 0.12, 0.26]} c="#4b6f5d" />
        <Ball p={[0.38, 0.4, 0]} s={[0.05, 0.05, 0.05]} c="#4b6f5d" />
      </group>
    </StaticBatch>
  );
}

const BEES = 7,
  BUTTERFLIES = 5,
  BIRDS = 2;
const WING = ["#f3ead7", "#e48a3c", "#f2c84b", "#c9a0d8", "#89b6dd"] as const;

/** Home's fountain garden (the mushroom fountain, its pots, trellis and
 * benches), drawn with its life. */
function Garden({ level }: { level: number }) {
  return (
    <group>
      <Cylinder p={[0, 0.28, 0]} s={[1.7, 0.4, 1.7]} c="#c7b58c" />
      <Cylinder p={[0, 0.53, 0]} s={[1.35, 0.16, 1.35]} c="#5caa9b" />
      <Cylinder p={[0, 0.85, 0]} s={[0.28, 0.75, 0.28]} c="#ddc99c" />
      <Ball p={[0, 1.4, 0]} s={[0.5, 0.4, 0.5]} c="#e2c785" />
      {Array.from({ length: level > 1 ? 12 : 6 }, (_, i) => (
        <Flowers
          key={i}
          p={[
            Math.sin((i * Math.PI) / (level > 1 ? 6 : 3)) * 2.05,
            0.15,
            Math.cos((i * Math.PI) / (level > 1 ? 6 : 3)) * 2.05,
          ]}
          color={i % 2 ? "#e8b443" : "#cc614a"}
        />
      ))}
      {level > 1 && (
        <>
          {[-2.7, 2.7].map((x) => (
            <Box key={x} p={[x, 1.5, 0]} s={[0.15, 3, 0.15]} c="#aa874d" />
          ))}
          <Box p={[0, 3, 0]} s={[5.7, 0.2, 1]} c="#c3a56b" />
          {[-2, -1, 0, 1, 2].map((x) => (
            <GlazedPanel
              key={`glass-${x}`}
              position={[x, 3.14, 0.85]}
              size={[0.95, 1.2, 0.045]}
              rotation={[-Math.PI / 2, 0, 0]}
            />
          ))}
          {[-2, -1, 0, 1, 2].map((x) => (
            <Ball key={x} p={[x, 3.05, 0]} s={[0.6, 0.27, 0.8]} c="#4d813c" />
          ))}
        </>
      )}
      {level > 2 && (
        <>
          <Bench p={[-3, 0.15, 1.8]} rotation={0.4} />
          <Bench p={[3, 0.15, 1.8]} rotation={-0.4} />
          <Cylinder p={[0, 2.25, 0]} s={[0.5, 0.2, 0.5]} c="#e5c15d" />
        </>
      )}
    </group>
  );
}

/** Home's garden: water, creatures, props and the moments above. */
function GardenLife({ clock }: { clock: { t: number } }) {
  const geometries = useMemo(() => shapeGeometries("low"), []);
  const batch = useMemo(
    () => new PartBatch({ sphere: 64, box: 48, cone: 4, capsule: 8 }),
    [],
  );
  const tier = useStage((s) => s.tier) ?? "high";
  useFrame(() => {
    const t = clock.t;
    batch.begin();
    const still = tier === "low";
    // Bees: loops between pots, quicker after watering.
    const busy = fx.water >= 0 && t - fx.water < 8 ? 1 : 0;
    for (let i = 0; i < (still ? 4 : BEES); i++) {
      const pot = potAt((i * 5 + Math.floor((t * 0.07 + i * 0.37) % POTS)) % POTS);
      const a = t * (1.6 + busy + (i % 3) * 0.3) + i * 2.1;
      const r = 0.35 + 0.15 * Math.sin(t * 0.9 + i);
      const x = pot[0] * (busy ? 0.95 : 1) + Math.cos(a) * r,
        z = pot[1] * (busy ? 0.95 : 1) + Math.sin(a) * r,
        y = 1.15 + 0.12 * Math.sin(t * 3.1 + i * 1.7);
      const flap = Math.sin(t * 60 + i) * 0.5;
      batch.push(x, y, z, 0, a + Math.PI / 2, 0, 1);
      batch.part("sphere", "#e9b731", [0, 0, 0], [0.05, 0.045, 0.07]);
      batch.part("box", "#2a241c", [0, 0, -0.01], [0.102, 0.03, 0.025]);
      batch.part("box", "#f4f1e8", [0.04, 0.04, 0], [0.07, 0.006, 0.04], [0, 0, flap]);
      batch.part("box", "#f4f1e8", [-0.04, 0.04, 0], [0.07, 0.006, 0.04], [0, 0, -flap]);
      batch.pop();
    }
    // Butterflies: lazy figure-eights over the ring, wings beating slowly.
    for (let i = 0; i < (still ? 2 : BUTTERFLIES); i++) {
      const a = t * 0.35 + (i * Math.PI * 2) / BUTTERFLIES;
      const x = Math.sin(a) * (2.3 + 0.5 * Math.sin(a * 2 + i)),
        z = Math.cos(a) * (2.1 + 0.4 * Math.cos(a * 3 + i)),
        y = 1.35 + 0.25 * Math.sin(t * 1.3 + i * 2) + 0.1 * Math.sin(t * 5 + i);
      const beat = 0.25 + 0.85 * Math.abs(Math.sin(t * 7 + i * 1.3));
      const c = WING[i % WING.length];
      batch.push(x, y, z, 0, a + Math.PI, 0, 1);
      batch.part("capsule", "#3b2f27", [0, 0, 0], [0.012, 0.11, 0.012], [Math.PI / 2, 0, 0]);
      batch.push(0.01, 0, 0, 0, 0, -beat);
      batch.part("box", c, [0.07, 0, 0], [0.14, 0.006, 0.12]);
      batch.pop();
      batch.push(-0.01, 0, 0, 0, 0, beat);
      batch.part("box", c, [-0.07, 0, 0], [0.14, 0.006, 0.12]);
      batch.pop();
      batch.pop();
    }
    // Sparrows at the bird bath: hop, dip, and splash after a top-up.
    const [bx, bz] = GARDEN_BIRD_BATH;
    const splash = fx.bath >= 0 && t - fx.bath < 2.2 ? t - fx.bath : -1;
    for (let i = 0; i < BIRDS; i++) {
      const side = i ? 1 : -1;
      const hop = Math.max(0, Math.sin(t * 2.2 + i * 2.6)) ** 6 * 0.08;
      const dip = Math.max(0, Math.sin(t * 1.3 + i * 4)) ** 8;
      const lift = splash >= 0 ? Math.sin(Math.min(1, splash / 1.2) * Math.PI) * 0.45 : 0;
      batch.push(bx + side * 0.36, 1.2 + hop + lift, bz + 0.05 * side, 0, side * 1.4 + Math.sin(t * 0.4 + i), 0);
      batch.part("sphere", "#8a6a4c", [0, 0.06, 0], [0.07, 0.06, 0.09]);
      batch.part("sphere", "#d8c7a8", [0, 0.04, 0.02], [0.055, 0.04, 0.06]);
      batch.push(0, 0.12, 0.07, 0.3 + dip * 1.1, 0, 0);
      batch.part("sphere", "#6b4f38", [0, 0, 0], [0.045, 0.045, 0.045]);
      batch.part("cone", "#e0b14a", [0, 0, 0.055], [0.014, 0.04, 0.014], [Math.PI / 2, 0, 0]);
      batch.pop();
      batch.part("box", "#5f4632", [0, 0.08, -0.1], [0.06, 0.012, 0.08], [0.4, 0, 0]);
      batch.pop();
    }
    // Droplets: a splash in the bath, the watering arc over the pots, and
    // the coin's ripple ring in the basin.
    if (splash >= 0)
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785,
          u = splash * 1.6;
        batch.part("sphere", "#bfe3ea", [bx + Math.cos(a) * u * 0.35, 1.15 + u * 0.6 - u * u * 0.55, bz + Math.sin(a) * u * 0.35], [0.025, 0.025, 0.025]);
      }
    const water = fx.water >= 0 && t - fx.water < 3 ? t - fx.water : -1;
    if (water >= 0) {
      const [cx, cz] = GARDEN_WATERING_CAN;
      // The spout pours toward the nearest pots.
      for (let i = 0; i < 14; i++) {
        const u = ((water * 1.4 + i / 14) % 1) * 1;
        const tx = cx * 0.55,
          tz = cz * 0.62;
        batch.part("sphere", "#a9d6e8", [cx + (tx - cx) * u, 1.15 + u * 0.4 - u * u * 0.9, cz + (tz - cz) * u], [0.03, 0.04, 0.03]);
      }
    }
    const coin = fx.coin >= 0 && t - fx.coin < 2.4 ? t - fx.coin : -1;
    if (coin >= 0) {
      if (coin < 0.75) {
        // From the player's hand to the basin water in a little arc.
        const u = coin / 0.75;
        const sx = runtime.x,
          sz = runtime.z;
        const ex = sx * 0.28,
          ez = sz * 0.28;
        batch.part(
          "sphere",
          "#e9c55a",
          [sx + (ex - sx) * u, 1.1 + u * 0.7 - u * u * 1.2, sz + (ez - sz) * u],
          [0.05, 0.012, 0.05],
          [coin * 18, 0, coin * 7],
        );
      } else {
        const u = (coin - 0.75) / 1.65;
        const ex = runtime.x * 0.28,
          ez = runtime.z * 0.28;
        for (let i = 0; i < 10; i++) {
          const a = i * 0.628;
          batch.part("sphere", "#d8f1f2", [ex + Math.cos(a) * u * 0.5, 0.63, ez + Math.sin(a) * u * 0.5], [0.03 * (1 - u) + 0.008, 0.008, 0.03 * (1 - u) + 0.008]);
        }
      }
    }
    // Petals from a picked flower.
    const pick = fx.pick >= 0 && t - fx.pick < 1.2 ? t - fx.pick : -1;
    if (pick >= 0) {
      const [px, pz] = potAt(fx.pickPot);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + pick;
        batch.part("box", i % 2 ? "#e8b443" : "#cc614a", [px + Math.cos(a) * pick * 0.5, 1.05 + pick * 0.5 - pick * pick * 0.6, pz + Math.sin(a) * pick * 0.5], [0.05, 0.006, 0.04], [a, a * 2, 0]);
      }
    }
    batch.end();
  });
  return (
    <group name="garden-life">
      <StaticBatch id="home-garden">
        <Garden level={3} />
      </StaticBatch>
      <FountainWater spec={GARDEN_FOUNTAIN} position={[0, 0, 0]} />
      <GardenProps />
      {SHAPES.map((shape) => (
        <instancedMesh
          key={shape}
          name={`garden-life-${shape}`}
          ref={(mesh) => {
            if (mesh) {
              batch.meshes[shape] = mesh;
              mesh.count = 0;
              mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            } else delete batch.meshes[shape];
          }}
          args={[geometries[shape], partMaterial(), batch.capacity[shape]]}
          frustumCulled={false}
          receiveShadow
          userData={{ noBake: true }}
          dispose={null}
        />
      ))}
    </group>
  );
}

/**
 * Mounted in the hub: registers this world's seats (and Home's garden
 * things) as interactables, keeps the focus on what is in reach, and says
 * a small ambient line a moment after you sit down.
 */
export function OutdoorLife({ world }: { world: WorldId }) {
  const active = useWorldActive();
  const clock = useRef({ t: 0, beatFor: null as Seat | null }).current;
  useEffect(() => {
    if (!active) return;
    const items = outdoorSeats(world).map((seat) => seatItem(world, seat));
    if (world === "home") items.push(...gardenItems(clock));
    const off = registerInteractables(items);
    exposeQa({
      outdoor: {
        seats: () => outdoorSeats(world).map(({ id, x, z }) => ({ id, x: +x.toFixed(2), z: +z.toFixed(2) })),
        use: (id: string) => {
          const item = items.find((entry) => entry.id === id);
          return item ? activate(item, "script") : false;
        },
        seated: () => playerSeat.seat?.id ?? null,
      },
    });
    return () => {
      off();
      clearFocus();
      playerSeat.seat = null;
    };
  }, [world, active, clock]);
  useFrame((_, delta) => {
    if (!active) return;
    clock.t += Math.min(delta, 0.05);
    const g = useGame.getState();
    const blocked =
      g.scene !== "hub" ||
      g.paused ||
      g.overlayLocked ||
      g.traveling ||
      g.panel !== "none" ||
      !!useGameMode.getState().active ||
      !gameInputEnabled(useStage.getState()) ||
      g.near !== "";
    updateFocus(runtime.x, runtime.z, runtime.heading, blocked);
    // One quiet line per sit, once the pose has settled.
    const seat = playerSeat.seat;
    if (!seat) clock.beatFor = null;
    else if (clock.beatFor !== seat && performance.now() - playerSeat.since > 2600) {
      clock.beatFor = seat;
      say(seatBeat(night()));
    }
  });
  const [hx, hz] = hillCentre(world);
  return (
    <>
      {/* The hill lives here with the floors that make its stairs climbable. */}
      <StargazingHill position={[hx, 0, hz]} />
      {world === "home" && <GardenLife clock={clock} />}
      <Suspense fallback={null}>
        <Bikes world={world} />
      </Suspense>
    </>
  );
}

/**
 * Mounted in an interior: the room's park benches (and the Town Hall's wall
 * benches) can be sat on too. The room kit's own focus loop picks them up;
 * rooms without a kit run the focus here.
 */
export function IndoorSeats({ scene, world, kit }: { scene: string; world: WorldId; kit: boolean }) {
  const clock = useRef({ beatFor: null as Seat | null, top: 0, avatar: null as THREE.Object3D | null }).current;
  const three = useThree((s) => s.scene);
  useEffect(() => {
    const room = roomFor(scene);
    const free = (x: number, z: number) =>
      Math.abs(x) <= room.walkX && z >= room.minZ && z <= room.maxZ && !inFurniture(scene, x, z);
    const items = indoorSeats(scene, room).map((seat) => seatItem(world, seat, `indoor:${scene}`, free));
    const off = registerInteractables(items);
    // The room component's own big furniture joins the walking collision.
    setRoomExtraSolids(scene, roomFurnitureSolids(scene));
    exposeQa({
      indoorSeats: {
        ids: () => items.map((item) => item.id),
        use: (id: string) => {
          const item = items.find((entry) => entry.id === id);
          return item ? activate(item, "script") : false;
        },
      },
    });
    return () => {
      off();
      setRoomExtraSolids(scene, null);
      playerSeat.seat = null;
    };
  }, [scene, world]);
  useFrame(() => {
    // A room kit's seat (sofa, bench, cushion): settle the sit pose onto its
    // cushion. Runs after the kit's SeatLift, so this height wins.
    const kitSeat = playerSeat.kitSeat;
    const top = kitSeat ? (SEAT_TOPS[kitSeat.id] ?? 0) * kitSeat.scale : 0;
    if (top > 0) clock.top = top;
    playerSeat.indoor = top > 0;
    if (clock.top > 0 && (top > 0 || (playerSeat.blend > 0 && !playerSeat.seat))) {
      if (!clock.avatar?.parent) clock.avatar = three.getObjectByName("scene-root")?.getObjectByName("village-player") ?? null;
      const standing = 0.18 + (kitSeat?.lift ?? 0);
      if (clock.avatar) clock.avatar.position.y = standing + (seatedRootY(clock.top) - standing) * playerSeat.blend;
      if (!kitSeat && playerSeat.blend <= 0.002) clock.top = 0;
    }
    const g = useGame.getState();
    if (!kit) {
      const blocked =
        g.paused || g.overlayLocked || g.traveling || g.panel !== "none" || !!useGameMode.getState().active || !gameInputEnabled(useStage.getState()) || g.near !== "";
      updateFocus(runtime.x, runtime.z, runtime.heading, blocked);
    }
    const seat = playerSeat.seat;
    if (!seat) clock.beatFor = null;
    else if (clock.beatFor !== seat && performance.now() - playerSeat.since > 2600) {
      clock.beatFor = seat;
      say(INDOOR_BEATS[Math.floor(playerSeat.since) % INDOOR_BEATS.length]);
    }
  });
  return null;
}
/** Seat surface heights (prop-local, × the placement's scale) of the room
 * kits' seats by id: sofa and armchair cushions, bench slats, chair, cushion. */
const SEAT_TOPS: Record<string, number> = { sofa: 0.67, armchair: 0.67, bench: 0.56, chair: 0.62, cushion: 0.22, "bean-bag": 0.58, "window-seat": 0.73 };
const INDOOR_BEATS = [
  "You take a breather and look around the room.",
  "Nice to sit for a minute.",
  "You people-watch for a bit.",
];
