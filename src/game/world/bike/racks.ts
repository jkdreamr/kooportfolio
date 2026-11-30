import { campus } from "../../core/campus";
import { campusDistrictScale, campusDistrictOffsetZ } from "../../core/campusDistrict";
import { BIKE_RACK_SOLIDS } from "../../core/bikeRacks";
import type { WorldId } from "../../core/worlds";
import { CAMPUS_COLOURS, tube, type BikePart, type BikeVariant, type V3 } from "./bikeModel";

/**
 * Where the parked bicycles stand, per world (world space; heading 0 faces
 * +z). Every rack bike except the Cyclist's is meant to be rideable later:
 * ids are stable. Each rack's walk solid lives with the engine's scenery
 * (CommunityScenery for Home and Korea, campusDistrict for Stanford) and is
 * sized to the footprint below (core/bikeRacks; tests/bikeModel.test.ts
 * checks the fit).
 */
export type RackBike = {
  id: string;
  variant: BikeVariant;
  colour: string;
  x: number;
  z: number;
  /** Ground height under the rack. */
  y: number;
  heading: number;
  /** Roll about the tyre line: + tips toward the bike's right. */
  roll: number;
  steer: number;
  crank: number;
  /** Leans on its kickstand (drawn) rather than a hoop or dock. */
  stand: boolean;
  rack: string;
  rideable: boolean;
};
export type BikeRacks = { bikes: RackBike[]; props: BikePart[] };

const KICK = -0.1;
/** The villages' ground (core/walkSurfaces GROUND_Y); the campus lawn sits
 * lower (its parcel is scaled 0.85 in height). */
const GROUND = 0.18,
  CAMPUS_LAWN = 0.16;
/** Campus parcel-local (unscaled) → world: the parcel is turned by π. */
const fromCampus = (x: number, z: number) =>
  [campus.x - x * campusDistrictScale[0], campus.z - (z * campusDistrictScale[2] + campusDistrictOffsetZ)] as const;

/** Bikes side by side across `axis` ("x": lined up along x, bikes face ±z). */
function row(
  rack: string,
  variant: BikeVariant,
  n: number,
  [cx, cz]: readonly [number, number],
  spacing: number,
  heading: number,
  colours: readonly string[],
  opts: { alternate?: boolean; stand?: boolean; along: "x" | "z"; rideable?: boolean; y?: number },
): RackBike[] {
  return Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * spacing;
    const flip = opts.alternate && i % 2 ? Math.PI : 0;
    return {
      id: `${rack}-${i + 1}`,
      variant,
      colour: colours[i % colours.length],
      x: cx + (opts.along === "x" ? o : 0),
      z: cz + (opts.along === "z" ? o : 0),
      y: opts.y ?? GROUND,
      heading: heading + flip,
      roll: opts.stand ? KICK : 0,
      steer: opts.stand ? (i % 2 ? -0.22 : 0.3) : 0.04 * (i % 3) - 0.04,
      crank: 0.6 + i * 1.3,
      stand: !!opts.stand,
      rack,
      rideable: opts.rideable ?? true,
    };
  });
}

/** An inverted-U hoop (posts and a bar), lying along `heading`. */
function hoop(x: number, y: number, z: number, heading: number, out: BikePart[]) {
  const c = "#5f6a70",
    dx = Math.sin(heading) * 0.3,
    dz = Math.cos(heading) * 0.3,
    top = y + 0.62;
  const a: V3 = [x - dx, y, z - dz],
    b: V3 = [x + dx, y, z + dz];
  out.push(tube(a, [a[0], top, a[2]], 0.035, c, "cyl"));
  out.push(tube(b, [b[0], top, b[2]], 0.035, c, "cyl"));
  out.push(tube([a[0], top, a[2]], [b[0], top, b[2]], 0.035, c, "cyl"));
}

/** A low dock post with a green cap beside a bike's front wheel. */
function dock(bike: RackBike, out: BikePart[]) {
  const s = Math.sin(bike.heading),
    c = Math.cos(bike.heading);
  // Bike-local (0.12, ·, 0.42) → world.
  const x = bike.x + c * 0.13 + s * 0.4,
    z = bike.z - s * 0.13 + c * 0.4;
  out.push({ geo: "box", p: [x, bike.y + 0.21, z], s: [0.14, 0.42, 0.2], q: [0, Math.sin(bike.heading / 2), 0, Math.cos(bike.heading / 2)], c: "#e3e6df" });
  out.push({ geo: "box", p: [x, bike.y + 0.43, z], s: [0.16, 0.035, 0.22], q: [0, Math.sin(bike.heading / 2), 0, Math.cos(bike.heading / 2)], c: "#3fae6a" });
}

/** Home main street: three village bikes on their stands. */
const [[hx, hz]] = BIKE_RACK_SOLIDS.home,
  [[kx, kz], [px, pz], [sx, sz]] = BIKE_RACK_SOLIDS.korea,
  [[cx, cz], [qx, qz]] = BIKE_RACK_SOLIDS.campus;
export const HOME_RACK = [hx, hz] as const;
/** Korea riverside deck: the public bike dock west of the picnic deck. */
export const KOREA_DOCK = [kx, kz] as const;
/** Stanford: the cafe rack and the Quad rack (parcel-local, unscaled). */
export const CAMPUS_CAFE_RACK = [cx, cz] as const;
export const CAMPUS_QUAD_RACK = [qx, qz] as const;

function build(world: WorldId): BikeRacks {
  const props: BikePart[] = [];
  if (world === "home")
    return {
      bikes: row("home-street", "campus", 3, HOME_RACK, 0.5, Math.PI / 2, ["#8b5d4e", "#657e70", "#b29a68"], {
        alternate: true,
        stand: true,
        along: "z",
      }),
      props,
    };
  if (world === "korea") {
    const bikes = row("korea-dock", "city", 6, KOREA_DOCK, 0.6, -Math.PI / 2, ["#3fae6a"], { along: "z" });
    bikes.push(...row("korea-plaza-dock", "city", 5, [sx, sz - 0.15], 0.6, 0, ["#3fae6a"], { along: "x" }));
    for (const bike of bikes) dock(bike, props);
    // The Cyclist's own road bike by the picnic mat: his, not rideable.
    bikes.push({
      id: "korea-cyclist",
      variant: "road",
      colour: "#3c8a63",
      x: px,
      z: pz,
      y: GROUND,
      heading: 0.2,
      roll: KICK,
      steer: 0.3,
      crank: 2.2,
      stand: true,
      rack: "picnic",
      rideable: false,
    });
    return { bikes, props };
  }
  const bikes: RackBike[] = [];
  const cafe = fromCampus(...CAMPUS_CAFE_RACK),
    quad = fromCampus(...CAMPUS_QUAD_RACK);
  // The parcel is turned by π: a bike along parcel x faces world ∓x.
  bikes.push(...row("stanford-cafe", "campus", 4, cafe, 0.55, -Math.PI / 2, CAMPUS_COLOURS, { along: "z", alternate: true, y: CAMPUS_LAWN }));
  bikes.push(...row("stanford-quad", "campus", 5, quad, 0.55, 0, CAMPUS_COLOURS.slice(2), { along: "x", alternate: true, y: CAMPUS_LAWN }));
  for (const rack of ["stanford-cafe", "stanford-quad"]) {
    const inRack = bikes.filter((b) => b.rack === rack);
    // A hoop between each pair of bikes.
    for (let i = 0; i + 1 < inRack.length; i += 2) {
      const [a, b] = [inRack[i], inRack[i + 1]];
      hoop((a.x + b.x) / 2, a.y, (a.z + b.z) / 2, rack === "stanford-cafe" ? Math.PI / 2 : 0, props);
    }
    if (inRack.length % 2) {
      const last = inRack[inRack.length - 1],
        prev = inRack[inRack.length - 2];
      hoop(last.x + (last.x - prev.x) / 2, last.y, last.z + (last.z - prev.z) / 2, rack === "stanford-cafe" ? Math.PI / 2 : 0, props);
    }
  }
  return { bikes, props };
}

const cache = new Map<WorldId, BikeRacks>();
export function bikeRacks(world: WorldId): BikeRacks {
  let racks = cache.get(world);
  if (!racks) cache.set(world, (racks = build(world)));
  return racks;
}
