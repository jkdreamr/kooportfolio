import { PICNIC_SEATS, PICNIC_SEAT_Y } from "./koreaRiverSpots";

/** A picnicker facing −z: the sit pose puts the hips about 0.22 ahead of
 * the seat point, so the point sits that far behind the stool (hips on it). */
const picnicSit = (i: number): [number, number] => [PICNIC_SEATS[i][0], PICNIC_SEATS[i][1] + 0.22];
import type { Villager } from "./npcs";

// Small authored errands: actual storefronts, garden lanes and bench approaches.
// Seat positions are visual only; pathfinding always ends on the clear approach.
export const routines: Record<string, Pick<Villager, "route" | "stops">> = {
  cook: {
    route: [
      [-8, 17],
      [0, 10],
      [29, -5.6],
      [20, 10],
      [-3, 12],
    ],
    stops: {
      0: { duration: 8, heading: -Math.PI / 2 },
      2: { duration: 9, heading: Math.PI },
    },
  },
  gardener: {
    route: [
      [-4, -1],
      [4, 3],
      [20, 42],
      [20, 47],
      [-8, 17],
    ],
    stops: {
      2: { duration: 12, heading: -Math.PI / 2 },
      4: { duration: 7, heading: -Math.PI / 2 },
    },
  },
  musician: {
    route: [
      [-31, -8],
      [-27, -8],
      [-25, -19],
      [-14, -9],
      [-24, -5],
    ],
    stops: { 0: { duration: 13, heading: Math.PI } },
  },
  producer: {
    route: [
      [-33, -8],
      [-29, -4],
      [-17, -30],
      [-13, -30],
      [-7, -20],
    ],
    stops: { 0: { duration: 9, heading: Math.PI } },
  },
  reader: {
    route: [
      [39, 43.4],
      [43, 47],
      [40, 29],
      [5, -20],
      [5, -28],
      [0, -28],
    ],
    stops: {
      0: {
        duration: 20,
        heading: Math.PI,
        seat: { position: [10, 3.2], height: 0.865 },
      },
      4: { duration: 9, heading: -Math.PI / 2 },
    },
  },
  regular: {
    route: [
      [29, -7.2],
      [33, -4],
      [34, 10],
      [20, 10],
      [29, -4],
    ],
    stops: { 0: { duration: 12, heading: Math.PI } },
  },
  maker: {
    route: [
      [3.5, -12.6],
      [0, -9],
      [11, -2],
      [27, 13],
      [23, 15],
    ],
    stops: {
      0: { duration: 7, heading: Math.PI },
      3: { duration: 8, heading: Math.PI },
    },
  },
  researcher: {
    route: [
      [28, -12],
      [33, -13.5],
      [26, -23],
      [22, -26],
      [17, -24],
    ],
    stops: {
      0: { duration: 6, heading: -Math.PI / 2 },
      3: { duration: 8, heading: 0 },
    },
  },
};

export const extraLocals: Villager[] = [
  {
    id: "record-shopper",
    name: "Record shopper",
    color: "#9a715b",
    skin: "#d3a17d",
    hat: false,
    place: "music",
    lines: ["Still deciding between these two.", "I'll be here a while."],
    route: [
      [-29.4, -8],
      [-26, -4],
      [-16, -4],
      [-16, -8],
      [-24, -8],
    ],
    stops: { 0: { duration: 16, heading: Math.PI } },
  },
  {
    id: "home-neighbor",
    name: "Neighbor",
    color: "#a58c62",
    skin: "#a97655",
    hat: true,
    place: "writing",
    lines: [
      "The tomatoes are coming along.",
      "Just checking on them before I head back.",
    ],
    route: [
      [20, 53],
      [20, 47],
      [8, 35],
      [2, 20],
      [10, 29],
    ],
    stops: { 0: { duration: 15, heading: Math.PI / 2 } },
  },
  {
    id: "food-regular",
    name: "Lunch regular",
    color: "#a4644e",
    skin: "#d9a27a",
    hat: false,
    place: "photo",
    lines: ["Worth the wait.", "I'm getting the same thing as yesterday."],
    route: [
      [23, -13.7],
      [23, 15],
      [14, 10],
      [10, 3],
      [20, 3],
    ],
    stops: { 0: { duration: 17, heading: Math.PI } },
  },
  {
    id: "picnicker",
    name: "Picnicker",
    color: "#7b8e98",
    skin: "#bd8866",
    hat: true,
    place: "photo",
    lines: ["Found a spot in the shade.", "Saving the last bite for later."],
    route: [
      [31, -3.9],
      [31, -1.5],
      [23, -2],
      [18, 1],
      [21, 2],
    ],
    stops: {
      0: {
        duration: 23,
        heading: Math.PI,
        seat: { position: [31, -5.3], height: 0.865 },
      },
    },
  },
  {
    id: "river-walker",
    name: "River walker",
    color: "#648777",
    skin: "#e0b08b",
    hat: false,
    place: "photo",
    lines: ["It's cooler by the water.", "Taking the long way home."],
    // Along the south bank, then a long sit on a picnic mat (core/hanRiver).
    route: [
      [PICNIC_SEATS[0][0], PICNIC_SEATS[0][1] + 1.1],
      [10, 48.6],
      [16, 45.6],
      [-6, 45.6],
      [-10, 48.6],
    ],
    stops: {
      0: {
        duration: 24,
        heading: Math.PI,
        seat: { position: picnicSit(0), height: PICNIC_SEAT_Y },
      },
      3: { duration: 8, heading: Math.PI },
    },
  },
  {
    id: "photographer",
    name: "Photographer",
    color: "#927b9a",
    skin: "#b98260",
    hat: false,
    place: "photo",
    lines: [
      "Trying to catch the light.",
      "The booth's good for a less blurry one.",
    ],
    route: [
      [11, -13.15],
      [16, -13.15],
      [21, -7],
      [18, 1],
      [21, -11],
    ],
    stops: {
      0: { duration: 10, heading: Math.PI },
      3: { duration: 9, heading: Math.PI / 2 },
    },
  },
  {
    id: "mapmaker",
    name: "Mapmaker",
    color: "#be8259",
    skin: "#c99572",
    hat: true,
    place: "campus",
    lines: ["Hang on, let me fold this. Looking for somewhere?"],
    route: [
      [1.6, 6],
      [5, 8],
      [11, 8],
      [17, 12],
      [7, 11],
    ],
    stops: { 0: { duration: 20, heading: -Math.PI / 2 } },
  },
  {
    id: "dockhand",
    name: "Dockhand",
    color: "#386b77",
    skin: "#a47354",
    hat: false,
    place: "boathouse",
    lines: ["Mind the rope. First time out?"],
    route: [
      [-20, 9],
      [-16, 9],
      [-12, 5],
      [-13, 10],
      [-20, 13],
    ],
    stops: { 0: { duration: 10, heading: 0 } },
  },
  {
    id: "go-player",
    name: "Go player",
    color: "#9e5246",
    skin: "#d7a785",
    hat: false,
    place: "go",
    lines: ["I've been staring at the same corner for ten minutes."],
    route: [
      [-20, 16.5],
      [-17, 18],
      [-23, 18],
      [-27, 16],
      [-27, 11],
    ],
    stops: { 0: { duration: 12, heading: 0 } },
  },
  {
    id: "bridge-cyclist",
    name: "Cyclist",
    color: "#ad9a4e",
    skin: "#b67f5d",
    hat: true,
    place: "bridge",
    lines: ["Taking a breather. Good spot for it, isn't it?"],
    // A breather on a picnic mat by the south-bank cycle lane.
    route: [
      [PICNIC_SEATS[1][0], PICNIC_SEATS[1][1] + 1.1],
      [28, 48.8],
      [33, 45.6],
      [24, 45.6],
      [17, 48.6],
    ],
    stops: {
      0: {
        duration: 24,
        heading: Math.PI,
        seat: { position: picnicSit(1), height: PICNIC_SEAT_Y },
      },
    },
  },
];
