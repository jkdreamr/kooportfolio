import type { FloorSolid } from "./houseRooms";

/**
 * The Stanford gym's equipment, laid out like a real gym (pure data; the
 * view and the exercises load with the room, scenes/gym/). A station is
 * where the avatar works: `x, z` its root, facing `q` quarter turns
 * (0 faces the door, 1 faces +x), started from within reach of `prompt`
 * (station-local metres). `solids` are its footprints, station-local
 * [x, z, w, d] (collision and click-to-walk routes).
 */
export type GymStation = {
  id: string;
  name: string;
  x: number;
  z: number;
  heading: number;
  prompt: [number, number];
  solids: number[];
};
type Raw = [string, string, number, number, number, number, number, number[]?];
// prettier-ignore
const RAW: Raw[] = [
  ["latpull", "Lat pulldown", -13, -17.6, 2, 0, -0.9, [0, 0.25, 0.7, 1]],
  ["rack", "Power rack", -4.6, -17.4, 0, 0, 0.95, [-0.45, -0.4, 0.12, 0.12, 0.45, -0.4, 0.12, 0.12, -0.45, 0.4, 0.12, 0.12, 0.45, 0.4, 0.12, 0.12]],
  ["dumbbells", "Dumbbell rack", 0, -17.3, 0, 0, 0.9, [0, -0.95, 2.5, 0.6]],
  ["platform", "Deadlift platform", 4.6, -17.3, 1, -0.95, 0],
  ["hipthrust", "Hip-thrust bench", 12.6, -17.2, 3, 0.9, 0, [0, -0.36, 1, 0.38]],
  ["cablerow", "Seated cable row", -14.8, -13, 1, -0.85, 0, [0, 0.2, 0.45, 1.7]],
  ["tower", "Cable tower", -14.6, -9.6, 3, 0, -0.9, [0, 0.5, 1.7, 0.35]],
  ["flatbench", "Flat bench", -3.2, -12, 1, -0.85, 0, [0, -0.15, 0.4, 1.2, 0, -0.5, 1.25, 0.14]],
  ["incline", "Incline bench", 1, -12, 1, -0.85, 0, [0, -0.2, 0.45, 1.1, 0, -0.62, 1.25, 0.14]],
  ["calf", "Calf block", -7.6, -11.6, 0, 0, 0.85, [0, 0.45, 0.12, 0.12]],
  ["pulldip", "Pull-up and dip tower", 10.4, -12.2, 0, 0, 1.05, [-0.45, -0.25, 0.12, 0.12, 0.45, -0.25, 0.12, 0.12, 0, -0.3, 0.5, 0.12]],
  ["chestpress", "Chest press", -15, -3.4, 1, 0, 0.95, [0, -0.05, 1, 0.9]],
  ["pecdeck", "Pec deck", -15, -0.4, 1, 0, 0.95, [0, -0.05, 1, 0.9]],
  ["shoulderpress", "Shoulder press", -15, 2.6, 1, 0, 0.95, [0, -0.05, 1, 0.9]],
  ["legext", "Leg extension", -15, 5.6, 1, 0, 0.95, [0, -0.05, 0.9, 0.9]],
  ["legcurl", "Leg curl", -15, 8.6, 1, -0.85, 0, [0, 0.05, 0.6, 1.4]],
  ["legpress", "Leg press", -14.8, 11.8, 1, -0.9, 0.2, [0, 0.2, 0.9, 1.6]],
  ["kettlebells", "Kettlebell rack", 12, -3.2, 1, -0.9, 0.2, [0, -0.85, 1.6, 0.45]],
  ["ropes", "Battle ropes", 10.8, 1.2, 1, -0.85, 0, [0, 2.6, 0.3, 0.3]],
  ["plyo", "Plyo boxes", 7.6, -3.2, 1, -0.85, -0.1, [0, 0.5, 0.45, 0.45, 0.75, 0.55, 0.32, 0.32]],
  ["turf", "Open turf", 8.6, 4.4, 0, 0, 0],
  ["bag", "Heavy bag", 12.8, 6, 1, -0.85, 0, [0, 0.6, 0.45, 0.45, 0, 1.15, 0.2, 0.2]],
  ["treadmill", "Treadmill", 4.6, 10.6, 1, -0.85, 0, [0, 0.1, 0.7, 1.5]],
  ["bike", "Exercise bike", 7.4, 10.6, 1, -0.8, 0, [0, 0.1, 0.45, 1]],
  ["erg", "Rowing machine", 10, 10.6, 1, -0.8, 0.1, [0, 0.1, 0.5, 1.9]],
  ["climber", "Stair climber", 12.8, 10.6, 1, -0.85, 0, [0, 0.15, 0.75, 0.9]],
  ["mata", "Mat", -9.6, 9.2, 1, -0.75, 0],
  ["matb", "Floor mat", -6.4, 9.2, 1, -0.75, 0],
  ["stretch", "Stretch mat", -9.6, 12.8, 1, -0.75, 0, [0.95, -0.42, 0.8, 0.1]],
];
export const GYM_STATIONS: GymStation[] = RAW.map(([id, name, x, z, q, px, pz, solids = []]) => ({
  id,
  name,
  x,
  z,
  heading: (q * Math.PI) / 2,
  prompt: [px, pz],
  solids,
}));

/** Station-local (x, z) → world. */
export function gymWorld(s: GymStation, x: number, z: number): [number, number] {
  const c = Math.cos(s.heading),
    n = Math.sin(s.heading);
  return [s.x + x * c + z * n, s.z - x * n + z * c];
}

/** Within this of a station's prompt point, interact starts it. */
export const GYM_REACH = 1.1;
/** The station whose prompt the player stands at, if any. */
export function gymStationAt(x: number, z: number): GymStation | undefined {
  let best: GymStation | undefined,
    near = GYM_REACH;
  for (const s of GYM_STATIONS) {
    const [px, pz] = gymWorld(s, ...s.prompt);
    const d = Math.hypot(px - x, pz - z);
    if (d < near) [best, near] = [s, d];
  }
  return best;
}
export const gymStation = (id: string) => GYM_STATIONS.find((s) => s.id === id);

/**
 * The rest of a busy gym (not stations): twins of the machines, plate
 * trees, shelves, sleds, cubbies. [kind, x, z, quarter turns]; scenes/gym
 * draws each kind, and its footprint (w × d, local) is GYM_DECOR_SIZE.
 */
// prettier-ignore
export const GYM_DECOR: [string, number, number, number][] = [
  ["rack2", -10.8, -18, 0], ["plates", -6.4, -18.5, 0], ["kbshelf", -2.7, -18.6, 0], ["plates", 6.6, -18.4, 0],
  ["dbrack2", 8.9, -18.6, 0], ["adj", -1.1, -12, 1], ["smith", 4.3, -12.2, 0], ["bench2", -11.2, -8.4, 1],
  ["locker", 15.4, -12.6, 1], ["adj", -10.5, -2.6, 1], ["adj", -10.5, 0.6, 1], ["dbtree", -10.5, 3.6, 0],
  ["adj", -10.5, 6, 1], ["plates", -12.2, -5.3, 0], ["smith", 4.7, -0.6, 0], ["adj", 4.7, 3.6, 0],
  ["sled", 14.3, -1.4, 1], ["sled", 14.3, 3.4, 1], ["mbshelf", 6.9, 6.9, 0], ["treadmill2", 4.6, 13.2, 1],
  ["elliptical", 7.4, 13.2, 1], ["bike2", 10, 13.2, 1], ["cubby", 0.6, -5.5, 0], ["locker", 13.4, -5.5, 0],
  ["fountain", -7, 18.4, 2], ["mats", -6.4, 12.8, 1], ["rack2", -6.8, -2.4, 0], ["dbrack2", -6.8, 1.6, 1],
  ["adj", -6.8, 4.8, 1], ["dbtree", 5.3, 6.6, 0], ["plates", 5.6, -4.8, 0], ["adj", -6.4, -14.2, 1],
  ["bench2", -1.4, -14.2, 1], ["adj", 2.8, -14.2, 1], ["kbshelf", -2.5, -6.6, 0], ["dbrack2", 2, -6.7, 2],
  ["plates", 13, -9, 0], ["bench2", -4.4, -3.2, 0], ["dbtree", -4.4, -0.4, 0], ["bench2", -4.4, 2.4, 0],
  ["plates", -4.4, 5, 0], ["adj", -4.2, 6.8, 0], ["bench2", 4.6, 1.5, 1], ["locker", -9.5, 17.9, 2],
  ["cubby", 10.8, 17.9, 2],
];
/** Footprints of the decor that blocks walking (w × d, station-local). */
// prettier-ignore
export const GYM_DECOR_SIZE: Record<string, [number, number]> = {
  rack2: [1, 0.9], plates: [0.5, 0.5], kbshelf: [1.2, 0.45], dbrack2: [1.7, 0.6], adj: [0.45, 1.2],
  smith: [1.4, 1], bench2: [0.4, 1.25], locker: [2.4, 0.5], dbtree: [0.6, 0.6], sled: [0.6, 0.8],
  mbshelf: [1.2, 0.4], treadmill2: [0.7, 1.5], elliptical: [0.6, 1.4], bike2: [0.45, 1], cubby: [2.4, 0.5],
  fountain: [0.5, 0.4],
};

/** Every station's and decor piece's footprints, in world space. */
export function gymSolids(): FloorSolid[] {
  const out: FloorSolid[] = [];
  for (const s of GYM_STATIONS)
    for (let i = 0; i < s.solids.length; i += 4) {
      const [x, z] = gymWorld(s, s.solids[i], s.solids[i + 1]);
      out.push({ x, z, hw: s.solids[i + 2] / 2, hd: s.solids[i + 3] / 2, turn: s.heading });
    }
  for (const [kind, x, z, q] of GYM_DECOR) {
    const size = GYM_DECOR_SIZE[kind];
    if (size) out.push({ x, z, hw: size[0] / 2, hd: size[1] / 2, turn: (q * Math.PI) / 2 });
  }
  return out;
}

/**
 * The room's lazy layer (scenes/gym) fills these in: the interact key
 * starts the station in reach, and during a set does one rep.
 */
export const gymHooks: { begin?: (id: string) => void; rep?: () => void } = {};
