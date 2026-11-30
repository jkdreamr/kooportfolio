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
  /** Floor fountain: jets in the paving south of the statue. */
  fountain: { x: -18.8, z: 5.6, cols: 5, rows: 3, gap: 0.9 },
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
  pigeons: [-13.6, -6.6] as P,
} as const;

const busker = PLAZA.stage;
export const KOREA_PLAZA_SOLIDS: readonly (readonly [number, number, number, number])[] = [
  ...PLAZA.planters.map(([x, z]) => [x, z, 0.9, 0.9] as const),
  ...PLAZA.lamps.map(([x, z]) => [x, z, 0.2, 0.2] as const),
  ...[PLAZA.coffee, PLAZA.info, PLAZA.news].map(([x, z, w, d]) => [x, z, w / 2, d / 2] as const),
  [...PLAZA.art, 0.7, 0.7],
  // The busker's buckets, amp and open case, in front of where he plays.
  [busker[0], busker[1] - 0.6, 0.65, 0.25],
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
    lines: ["One more. The statue's head keeps getting cut off."],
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
    lines: ["He knows every lamp post on this square."],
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
    lines: ["Ten minutes of sun, then back upstairs."],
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
    lines: ["Buckets carry further than you'd think."],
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
    lines: ["There's a quiz on the statue later. He made Hangul!"],
    route: tour(1.2, 0.6),
    stops: tourStops,
  },
  {
    id: "school-trip-b",
    figure: "student",
    name: "School trip",
    color: "#7a5f9a",
    skin: "#cf9d78",
    hat: false,
    place: "gwanghwamun",
    lines: ["Can we see the fountain next?"],
    route: tour(-0.6, 1),
    stops: tourStops,
  },
];
