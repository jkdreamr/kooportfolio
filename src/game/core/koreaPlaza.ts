import type { Villager } from "./npcs";

/**
 * Gwanghwamun-style dressing of the square around King Sejong (pure layout:
 * world/korea/KoreaPlaza draws it, core/world collides with it, the plaza
 * people below walk it). Solids are [x, z, half width, half depth].
 */
type P = readonly [number, number];
export const PLAZA = {
  /** Granite tree planters with a timber seating ledge (1.8 square). */
  planters: [
    [-21, -10],
    [-21, -6.4],
    [-8, -10],
    [-8, -6.4],
    [-8, -2.8],
    [-30.2, -10],
    [-27, -10],
    [-30.2, -6.4],
    [-27, -6.4],
  ] as P[],
  lamps: [
    [-19.3, -12],
    [-10, -8],
    [-22, 2.6],
    [-21.9, 9.4],
    [-13.9, 9.6],
    [-7, 3.5],
    [-25.4, -8.2],
    [-25.4, 0],
    [-31.3, -3],
  ] as P[],
  /** Kiosks [x, z, width, depth], serving toward +z. */
  coffee: [-16.4, -10.4, 2, 1.4],
  info: [-11, -10.4, 1.6, 1.2],
  news: [-12.4, 8.9, 1.5, 1.1],
  /** Ttareungyi-style share bikes (bike/racks), lined up along x. */
  dock: [-16.4, 9.35] as P,
  art: [-28.4, -2.2] as P,
  stage: [-28.6, 2.4] as P,
  /** The pocket park on the grey square by the bulletin board and flag
   * (its two benches are Landscape's, at (-2.7, 3.4) and (2.8, -2.9)):
   * the north-south and east-west walks through its middle stay open. */
  pocket: {
    /** Street trees in cast-iron grates. */
    grates: [
      [-5.1, -4.4],
      [-4.9, 5.6],
      [5.3, -1.9],
      [4.6, 6],
    ] as P[],
    /** Box planters of clipped shrubs [x, z, width, depth]. */
    planters: [
      [-3.6, -5.7, 2.2, 0.8],
      [5.9, 2.6, 0.8, 2.4],
    ],
    lamps: [
      [-4.4, 2.2],
      [3.6, 4.2],
    ] as P[],
    /** The janggi table, its two stools east and west of it. */
    janggi: [-4.1, -2.4] as P,
    vending: [5, -6.3] as P,
    fountain: [5.8, -0.1] as P,
    bins: [
      [-1.5, 3.65],
      [4, -2.65],
    ] as P[],
    /** Where the pigeons peck, in front of the south bench. */
    pigeons: [-2.5, 5.1] as P,
  },
} as const;
const pocket = PLAZA.pocket;
/** Korea's emptier corners, dressed (the census: no walkable spot far from
 * something drawn): the south-east riverside park, the hall's promenade,
 * the lawn south of the pavilion pond, the walk by Sungnyemun and a few
 * strays. Trees [x, z], benches [x, z, turn] (Models.Bench turned: π faces
 * −z, toward the river), lamps [x, z], picnic mats [x, z] (flat). */
export const KOREA_FILL = {
  trees: [
    [45, 59], [56, 69.5], [62, 66], [52, 71],
    [-23, 52], [-31, 16], [-11.5, -32.5], [-55, -17], [51.5, -8],
  ] as P[],
  benches: [
    [48, 62, Math.PI], [60, 62.8, Math.PI], [55, 66.5, Math.PI], [-25.5, 48.4, Math.PI], [-27.5, 15.4, Math.PI], [-18.2, 30.5, Math.PI / 2],
  ] as (readonly [number, number, number])[],
  lamps: [
    [52, 60], [64, 68.5], [47, 70], [-17.6, 28.5], [-17.6, 38], [-21, 48.6], [-25.4, 14.6], [-37, 33.5],
  ] as P[],
  mats: [
    [57.5, 64.2], [49.5, 68],
  ] as P[],
  /** Clipped shrub clumps (cheaper than trees). */
  shrubs: [
    [50, 64.5], [44, 67], [58, 57.5], [66.5, 64], [-26.8, 51.2],
  ] as P[],
};
const [jx, jz] = pocket.janggi;
/** Stool tops (world y) and seats either side of the janggi table. */
const STOOL = 0.62;

const busker = PLAZA.stage;
export const KOREA_PLAZA_SOLIDS: readonly (readonly [number, number, number, number])[] = [
  ...PLAZA.planters.map(([x, z]) => [x, z, 0.9, 0.9] as const),
  ...PLAZA.lamps.map(([x, z]) => [x, z, 0.2, 0.2] as const),
  ...[PLAZA.coffee, PLAZA.info, PLAZA.news].map(([x, z, w, d]) => [x, z, w / 2, d / 2] as const),
  [...PLAZA.art, 0.7, 0.7],
  // The busker's buckets, amp and open case, in front of where he plays.
  [busker[0], busker[1] - 0.6, 0.65, 0.25],
  // The pocket park: tree trunks, planters, lamps, the janggi table and its
  // stools, the vending machines, the drinking fountain, the bins.
  ...pocket.grates.map(([x, z]) => [x, z, 0.3, 0.3] as const),
  ...pocket.planters.map(([x, z, w, d]) => [x, z, w / 2, d / 2] as const),
  ...pocket.lamps.map(([x, z]) => [x, z, 0.2, 0.2] as const),
  [jx, jz, 0.45, 0.45],
  [jx - 0.78, jz, 0.2, 0.2],
  [jx + 0.78, jz, 0.2, 0.2],
  [pocket.vending[0], pocket.vending[1], 0.95, 0.35],
  [...pocket.fountain, 0.3, 0.3],
  ...pocket.bins.map(([x, z]) => [x, z, 0.22, 0.22] as const),
  ...KOREA_FILL.trees.map(([x, z]) => [x, z, 0.3, 0.3] as const),
  ...KOREA_FILL.benches.map(([x, z, t]) => (Math.abs(Math.sin(t)) > 0.5 ? [x, z, 0.3, 0.85] : [x, z, 0.85, 0.3]) as readonly [number, number, number, number]),
  ...KOREA_FILL.lamps.map(([x, z]) => [x, z, 0.2, 0.2] as const),
  ...KOREA_FILL.shrubs.map(([x, z]) => [x, z, 0.6, 0.6] as const),
];

/** A ledge seat on a planter's south side, facing south (+z); height is the cap top. */
const ledge = ([x, z]: P) => ({ position: [x, z + 0.58] as [number, number], height: 0.765 });
// The tour (the palace guide with her flag, two school-trip kids beside her):
// one loop, the same stops, each walker offset a little from the guide.
const tour = (dx: number, dz: number) =>
  (
    [
      [-22, -12.4],
      [-18.8, -7],
      [-15, -2.4],
      [-18.8, 2.9],
      [-22.4, 1],
    ] as const
  ).map(([x, z]) => [x + dx, z + dz] as [number, number]);
const tourStops = {
  0: { duration: 10, heading: Math.PI },
  1: { duration: 7, heading: 0 },
  3: { duration: 12, heading: Math.PI },
};
export const PALACE_TOUR = { route: tour(0, 0), stops: tourStops };
/** School-trip children's size against a grown-up villager (the route
 * only places them: they keep with the guide, behind her as she faces the
 * first stop). */
const CHILD = 0.76;

/** Plaza people: each wears an existing baked figure from another island. */
export const KOREA_PLAZA_PEOPLE: Villager[] = [
  {
    id: "plaza-tourist",
    figure: "visitor",
    name: "Tourist",
    color: "#c9864a",
    skin: "#e3b48e",
    hat: true,
    place: "sejong",
    route: [
      [-17, 2.9],
      [-12.4, -1.6],
      [-16.4, -8.7],
      [-23.4, -6],
      [-23.4, 3],
    ],
    // Photographing the statue, then a coffee.
    stops: { 0: { duration: 14, heading: -2.81 }, 2: { duration: 7, heading: Math.PI } },
  },
  {
    id: "dog-walker",
    figure: "neighbor",
    name: "Dog walker",
    color: "#6a7f8f",
    skin: "#c08a64",
    hat: true,
    place: "sejong",
    route: [
      [-12, -3.6],
      [-12.6, 3.6],
      [-20, 9.4],
      [-23.4, -2],
      [-16, -6.4],
    ],
    stops: { 0: { duration: 5, heading: Math.PI / 2 } },
  },
  {
    id: "plaza-office-worker",
    figure: "copy-editor",
    name: "Office worker",
    color: "#55708c",
    skin: "#d6a882",
    hat: false,
    place: "sejong",
    route: [
      [-9.5, 10.6],
      [-16.4, -8.7],
      [-8, -4.9],
      [-12, -12.6],
    ],
    stops: {
      1: { duration: 6, heading: Math.PI },
      2: { duration: 18, heading: 0, seat: ledge(PLAZA.planters[3]) },
    },
  },
  {
    id: "busker",
    figure: "drummer",
    name: "Busker",
    color: "#b0573f",
    skin: "#a87050",
    hat: false,
    place: "sejong",
    route: [
      [busker[0], busker[1] + 0.3],
      [-26.2, -3.4],
      [-23.4, -9],
      [-26, 0.6],
    ],
    stops: { 0: { duration: 30, heading: Math.PI }, 2: { duration: 4, heading: Math.PI } },
  },
  {
    id: "school-trip-a",
    figure: "classmate",
    name: "School trip",
    color: "#4f6fa0",
    skin: "#e6b995",
    hat: false,
    place: "gwanghwamun",
    route: tour(1.2, 0.6),
    scale: CHILD,
    follow: { leader: "palace-guide", offset: [0.7, 1.1] },
  },
  {
    id: "school-trip-b",
    figure: "student",
    name: "School trip",
    color: "#7a5f9a",
    skin: "#cf9d78",
    hat: false,
    place: "gwanghwamun",
    route: tour(-0.6, 1),
    scale: CHILD,
    follow: { leader: "palace-guide", offset: [-0.75, 1.8] },
  },
  // The pocket park: two grandfathers over a janggi board (they stretch
  // their legs to the vending machines between games) and a grandmother
  // feeding the pigeons from the south bench.
  {
    id: "janggi-cho",
    figure: "go-player",
    name: "Janggi player",
    color: "#6b7d5a",
    skin: "#c99a74",
    hat: true,
    place: "sejong",
    route: [
      [jx - 1.3, jz],
      [3.9, -4.9],
      [-1.6, -2.2],
    ],
    stops: {
      0: { duration: 48, heading: Math.PI / 2, seat: { position: [jx - 0.78, jz], height: STOOL } },
      1: { duration: 5, heading: Math.PI },
    },
  },
  {
    id: "janggi-han",
    figure: "go-regular",
    name: "Janggi player",
    color: "#8a5a4a",
    skin: "#b98463",
    hat: false,
    place: "sejong",
    route: [
      [jx + 1.3, jz],
      [5.2, -0.9],
      [1.6, 7.2],
      [-1.6, 1.6],
    ],
    stops: {
      0: { duration: 44, heading: -Math.PI / 2, seat: { position: [jx + 0.78, jz], height: STOOL } },
      1: { duration: 4, heading: Math.PI / 2 },
    },
  },
  {
    id: "pigeon-grandmother",
    figure: "home-neighbor",
    name: "Grandmother",
    color: "#9a6a7a",
    skin: "#d3a582",
    hat: true,
    place: "sejong",
    route: [
      [-2.7, 4.2],
      [-1.4, 6.8],
      [5.6, 4.6],
      [1.9, -3.6],
      [-1.6, 1.4],
    ],
    stops: { 0: { duration: 40, heading: 0, seat: { position: [-2.7, 3.4], height: 0.86 } } },
  },
  // The workout yard's regulars: a power-walker doing laps of the yard
  // with a stretch on the back stretcher, and a retiree working round the
  // machines (core/workoutStations).
  {
    id: "yard-walker",
    figure: "gym-walker",
    name: "Power walker",
    color: "#c8463a",
    skin: "#c99a74",
    hat: true,
    place: "sejong",
    route: [
      [-50.6, -1.6],
      [-35.4, -1.6],
      [-35.4, 8],
      [-49.9, 8],
      [-49.6, 5.6],
    ],
    stops: { 4: { duration: 9, heading: Math.PI / 2 } },
  },
  {
    id: "yard-retiree",
    figure: "gardener",
    name: "Retiree",
    color: "#5f7f8c",
    skin: "#d0a07c",
    hat: true,
    place: "sejong",
    route: [
      [-41.2, 1.35],
      [-37.7, 1.5],
      [-39.4, 6.6],
      [-45.6, 6.6],
    ],
    stops: {
      0: { duration: 16, heading: Math.PI },
      1: { duration: 10, heading: Math.PI },
    },
  },
];
