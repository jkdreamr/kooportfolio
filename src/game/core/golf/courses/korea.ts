/**
 * Pine Terraces (PLAN_GOLF §3.2): a Korean mountain course on cut terraces.
 * Original routing; no real course is copied. Metres on the card and in
 * the data (hole frame: tee at the origin, play toward −Z). Out of bounds
 * off the tee is played from the forward OB tee, lying 3.
 */
import type { Course, Hole } from "../types";
import { TERRACES } from "./tuning";

const PINES = ["pine", "pine", "pine", "maple"] as const;

const firstTerrace: Hole = {
  id: "k1",
  name: "First Terrace",
  par: 4,
  length: 320,
  note: "The tee sits 25 m above a terraced fairway. The stone wall on the right kicks balls back; the green lies in a bowl.",
  bearing: 0.4,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -70],
    [0, -200],
    [-6, -280],
    [-8, -320],
  ],
  fairway: [0, 0, 15, 13, 0],
  firstCut: 1.5,
  bounds: 30,
  sides: { left: "ob", right: "deep" },
  base: { seed: 101, amp: 0.4, rise: [25, 9, 2.5, 1.2, 1] },
  shapes: [{ k: "side", s0: 120, s1: 300, d: 21.5, h: 3, w: 3 }],
  walls: [
    {
      pts: [
        [19.8, -120],
        [19.8, -200],
        [14, -280],
        [12, -305],
      ],
      h: 2.6,
    },
  ],
  bunkers: [{ x: -29.5, z: -311, rx: 5, rz: 4, rot: 0.3, depth: 0.8, lip: 0.4 }],
  water: [],
  penalty: [],
  paths: [{ pts: [[8, 4], [24, -60], [26, -130], [28, -300]] }],
  rocks: [{ x: -25, z: -95, r: 2.6, h: 1.5 }],
  trees: [
    { pts: [[-36, 0], [-70, 0], [-70, -340], [-36, -340]], species: "pine", density: 0.45, seed: 31 },
    { pts: [[28, -110], [60, -110], [60, -340], [28, -340]], species: "pine", density: 0.45, seed: 32 },
  ],
  frame: PINES,
  green: { x: -8, z: -320, rx: 13, rz: 14, rot: 0.1, fringe: 1.4, tilt: [0, 0], tiers: [], mounds: [], bowl: 0.22 },
  pins: [
    [-8, -319],
    [-12, -325],
    [-3, -326],
  ],
  obTee: [0, -140],
};

const lantern: Hole = {
  id: "k2",
  name: "Lantern",
  par: 3,
  length: 135,
  note: "Across the ravine pond by the waterfall and the stone lantern. The green tilts toward the water.",
  bearing: -0.6,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -60],
    [0, -135],
  ],
  fairway: [0, 0, 0],
  firstCut: 1.5,
  bounds: 32,
  sides: { left: "deep", right: "ob" },
  base: { seed: 113, amp: 0.4, rise: [13, 2, 3] },
  shapes: [],
  walls: [],
  bunkers: [{ x: 15, z: -143, rx: 4, rz: 5.5, rot: -0.2, depth: 0.8, lip: 0.4 }],
  water: [
    {
      pts: [
        [-40, -66],
        [-14, -62],
        [10, -66],
        [36, -63],
        [40, -80],
        [30, -98],
        [8, -101],
        [-16, -100],
        [-38, -95],
      ],
    },
  ],
  penalty: [],
  paths: [{ pts: [[-8, 4], [-44, -40], [-46, -120], [-20, -150]] }],
  rocks: [
    { x: -29, z: -70, r: 2.6, h: 2 },
    { x: -29, z: -82, r: 2.2, h: 1.5 },
    { x: 29, z: -94, r: 2.4, h: 1.4 },
  ],
  trees: [
    { pts: [[-34, 10], [-70, 10], [-70, -170], [-48, -170]], species: "maple", density: 0.45, seed: 33 },
    { pts: [[34, 10], [70, 10], [70, -170], [44, -170]], species: "pine", density: 0.45, seed: 34 },
  ],
  frame: PINES,
  green: { x: 0, z: -135, rx: 13, rz: 11, rot: 0, fringe: 1.4, tilt: [0, -0.014], tiers: [], mounds: [] },
  pins: [
    [0, -136],
    [-6, -139],
    [6, -129.5],
  ],
};

const switchback: Hole = {
  id: "k3",
  name: "Switchback",
  par: 4,
  length: 345,
  note: "Uphill dogleg right on two terraces: the wide lower one leaves a blind approach, the narrow upper one a flat short iron.",
  bearing: 1.1,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -210],
    [40, -300],
    [52, -338],
  ],
  fairway: [0, 20, 12.5, 0],
  firstCut: 1.5,
  bounds: 34,
  sides: { left: "deep", right: "ob" },
  base: { seed: 127, amp: 0.35, rise: [0, 5, 11, 12] },
  shapes: [{ k: "side", s0: 150, s1: 245, d: 6, h: 3.5, w: 2.5 }],
  walls: [
    {
      pts: [
        [5.2, -150],
        [5.2, -205],
        [9, -235],
      ],
      h: 3.2,
    },
  ],
  bunkers: [
    { x: 66, z: -330, rx: 4, rz: 6, rot: 0.4, depth: 0.9, lip: 0.4 },
    { x: 33, z: -347, rx: 5, rz: 3.5, rot: 0.5, depth: 0.8, lip: 0.3 },
  ],
  water: [],
  penalty: [],
  paths: [{ pts: [[-8, 4], [-30, -100], [-28, -240], [20, -350]] }],
  rocks: [],
  trees: [
    { pts: [[30, -120], [80, -120], [90, -250], [50, -250]], species: "pine", density: 0.55, seed: 35 },
    { pts: [[-30, 0], [-70, 0], [-70, -330], [-30, -330]], species: "pine", density: 0.4, seed: 36 },
  ],
  frame: PINES,
  green: { x: 52, z: -338, rx: 12, rz: 12, rot: -0.3, fringe: 1.4, tilt: [0.006, 0.01], tiers: [], mounds: [] },
  pins: [
    [52, -337],
    [48, -341],
    [56, -342],
  ],
  obTee: [-6, -150],
};

const dragonsBack: Hole = {
  id: "k4",
  name: "Dragon's Back",
  par: 5,
  length: 480,
  note: "Along the ridge: a cliff on the left, out of bounds right, and a rock outcrop splitting the second landing area.",
  bearing: 2.2,
  tee: [0, 0],
  line: [
    [0, 0],
    [-10, -240],
    [10, -400],
    [20, -480],
  ],
  fairway: [0, 16, 17, 7],
  firstCut: 1.5,
  bounds: 32,
  sides: { left: "cliff", right: "ob" },
  base: { seed: 131, amp: 0.45, rise: [3, 6, 8, 9] },
  shapes: [],
  walls: [],
  bunkers: [
    { x: 18, z: -250, rx: 6, rz: 3.5, rot: 0.2, depth: 0.8, lip: 0.3 },
    { x: 36, z: -478, rx: 4, rz: 6, rot: 0.1, depth: 0.9, lip: 0.4 },
  ],
  water: [],
  penalty: [],
  paths: [{ pts: [[10, 4], [24, -100], [26, -300], [44, -460]] }],
  rocks: [
    { x: -1, z: -318, r: 5, h: 2.8 },
    { x: 4, z: -331, r: 3, h: 1.8 },
  ],
  trees: [{ pts: [[30, -20], [70, -20], [70, -500], [30, -500]], species: "pine", density: 0.45, seed: 37 }],
  frame: PINES,
  green: { x: 20, z: -480, rx: 12, rz: 14, rot: 0.1, fringe: 1.4, tilt: [-0.008, 0.008], tiers: [], mounds: [] },
  pins: [
    [20, -479],
    [16, -486],
    [24, -486],
  ],
  obTee: [-6, -150],
};

const pagoda: Hole = {
  id: "k5",
  name: "Pagoda",
  par: 3,
  length: 165,
  note: "Ten metres uphill to a shelf green under the pagoda. A false front: come up short and it rolls back down.",
  bearing: -1.4,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -60],
    [0, -125],
    [0, -165],
  ],
  fairway: [0, 0, 6.5, 8],
  firstCut: 1.5,
  bounds: 32,
  sides: { left: "ob", right: "deep" },
  base: { seed: 139, amp: 0.4, rise: [0, 5.5, 11, 12] },
  // A bank behind the shelf: long shots come back down toward the green.
  shapes: [{ k: "mound", x: 0, z: -208, r: 16, h: 1.2 }],
  walls: [],
  bunkers: [
    { x: -22.5, z: -172, rx: 4, rz: 5, rot: 0.2, depth: 0.9, lip: 0.4 },
    { x: 9, z: -186, rx: 5, rz: 3, rot: 0.3, depth: 0.8, lip: 0.3 },
  ],
  water: [],
  penalty: [],
  paths: [{ pts: [[8, 4], [36, -70], [34, -170]] }],
  rocks: [],
  trees: [
    { pts: [[-34, 10], [-70, 10], [-70, -200], [-36, -200]], species: "maple", density: 0.45, seed: 39 },
    { pts: [[34, 10], [70, 10], [70, -200], [36, -200]], species: "pine", density: 0.45, seed: 40 },
  ],
  frame: PINES,
  green: { x: 0, z: -166, rx: 15, rz: 13.5, rot: 0, fringe: 1.4, tilt: [0, -0.006], tiers: [], mounds: [], falseFront: { h: 0.22, w: 3.5 } },
  pins: [
    [0, -167],
    [-6, -168.5],
    [7, -168],
  ],
};

const nightLights: Hole = {
  id: "k6",
  name: "Night Lights",
  par: 4,
  length: 365,
  note: "Downhill toward the city view. A pond runs along the left of the green.",
  bearing: 0.9,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -200],
    [-8, -320],
    [-12, -365],
  ],
  fairway: [0, 16, 14, 0],
  firstCut: 1.5,
  bounds: 30,
  sides: { left: "ob", right: "deep" },
  base: { seed: 151, amp: 0.4, rise: [15, 6.5, 1.5, 0.6] },
  shapes: [],
  walls: [],
  bunkers: [{ x: 6, z: -380, rx: 6, rz: 3.5, rot: 0.3, depth: 0.8, lip: 0.35 }],
  water: [
    {
      pts: [
        [-34, -346],
        [-28, -352],
        [-28, -372],
        [-36, -380],
        [-46, -374],
        [-46, -352],
      ],
    },
  ],
  penalty: [],
  paths: [{ pts: [[8, 4], [26, -80], [26, -360]] }],
  rocks: [],
  trees: [
    { pts: [[-36, 0], [-70, 0], [-70, -330], [-36, -330]], species: "pine", density: 0.45, seed: 41 },
    { pts: [[30, 0], [70, 0], [70, -380], [36, -380]], species: "maple", density: 0.4, seed: 42 },
  ],
  frame: PINES,
  green: { x: -12, z: -365, rx: 13, rz: 13, rot: 0, fringe: 1.4, tilt: [0.008, -0.006], tiers: [], mounds: [] },
  pins: [
    [-12, -364],
    [-17, -368],
    [-6, -370],
  ],
  obTee: [0, -170],
};

export const TERRACES_HOLES: Hole[] = [firstTerrace, lantern, switchback, dragonsBack, pagoda, nightLights];

export const PINE_TERRACES: Course = {
  id: "korea",
  name: "Pine Terraces",
  tuning: TERRACES,
  holes: TERRACES_HOLES,
};
