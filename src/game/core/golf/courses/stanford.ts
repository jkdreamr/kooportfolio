/**
 * The Foothills (PLAN_GOLF §3.2): California oak-savanna parkland with
 * links firmness. Original routing; no real course is copied. Yards on the
 * card, metres in the data (hole frame: tee at the origin, play toward −Z).
 */
import type { Course, Hole } from "../types";
import { FOOTHILLS } from "./tuning";

const arboretum: Hole = {
  id: "s1",
  name: "Arboretum",
  par: 4,
  length: 340,
  note: "Wide and gently downhill. Mind the fairway bunker on the right.",
  bearing: 0.3,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -60],
    [0, -130],
    [2, -205],
    [1, -265],
    [0, -311],
  ],
  fairway: [0, 15, 23, 21, 17, 0],
  firstCut: 2.5,
  bounds: 46,
  sides: { left: "deep", right: "ob" },
  base: { seed: 11, amp: 0.6, rise: [4, 3.6, 2.8, 1.8, 1.1, 0.8] },
  shapes: [
    { k: "mound", x: -40, z: -150, r: 16, h: 1.6 },
    { k: "mound", x: 38, z: -240, r: 14, h: 1.3 },
    { k: "mound", x: -24, z: -296, r: 8, h: 0.8 },
  ],
  walls: [],
  bunkers: [{ x: 20, z: -197, rx: 9, rz: 5.5, rot: 0.35, depth: 0.7, lip: 0.25 }],
  water: [],
  penalty: [],
  paths: [
    {
      pts: [
        [-9, 6],
        [-34, -40],
        [-38, -160],
        [-33, -270],
        [-24, -318],
        [-6, -340],
      ],
    },
  ],
  rocks: [],
  trees: [
    { pts: [[-44, 10], [-90, 10], [-92, -360], [-46, -360]], species: "oak", density: 0.29, seed: 3 },
    { pts: [[44, -10], [80, -10], [80, -350], [46, -350]], species: "eucalyptus", density: 0.35, seed: 4 },
    { pts: [[-40, -335], [40, -335], [40, -380], [-40, -380]], species: "oak", density: 0.24, seed: 5 },
  ],
  specimens: [
    { x: -27, z: -226, species: "oak", size: 1.25 },
    { x: 22, z: -340, species: "oak", size: 1.15 },
  ],
  green: {
    x: 0,
    z: -311,
    rx: 11.5,
    rz: 15,
    rot: 0.12,
    fringe: 1.6,
    tilt: [0.004, -0.012],
    tiers: [{ dir: [0, -1], at: 2, h: 0.22, w: 10 }],
    mounds: [{ x: 9, z: -327, r: 5, h: 0.07 }],
  },
  pins: [
    [-2, -302],
    [5, -304],
    [3, -321.5],
  ],
};


const dish: Hole = {
  id: "s2",
  name: "The Dish",
  par: 3,
  length: 150,
  note: "Over the dry creek to a two-level green. Short is in the creek.",
  bearing: -0.9,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -70],
    [1, -137],
  ],
  fairway: [0, 0, 0],
  firstCut: 2,
  bounds: 40,
  sides: { left: "deep", right: "deep" },
  base: { seed: 23, amp: 0.5, rise: [3.2, 1.6, 1.2] },
  shapes: [{ k: "mound", x: 26, z: -60, r: 14, h: 1.4 }],
  walls: [],
  bunkers: [
    { x: -11, z: -122.5, rx: 6.5, rz: 3.6, rot: -0.3, depth: 0.85, lip: 0.4 },
    { x: 22.5, z: -142, rx: 4, rz: 6, rot: 0.2, depth: 0.7, lip: 0.3 },
  ],
  water: [],
  penalty: [
    {
      pts: [
        [-60, -103],
        [-30, -100],
        [0, -104],
        [30, -99],
        [60, -101],
        [60, -111],
        [30, -109],
        [0, -114],
        [-30, -110],
        [-60, -113],
      ],
    },
  ],
  paths: [
    {
      pts: [
        [-8, 5],
        [-26, -40],
        [-27, -98],
        [-24, -150],
      ],
    },
  ],
  rocks: [
    { x: -18, z: -106, r: 1.6, h: 0.6 },
    { x: 12, z: -108, r: 1.3, h: 0.5 },
    { x: 34, z: -104, r: 1.8, h: 0.7 },
  ],
  trees: [
    { pts: [[-36, 0], [-75, 0], [-75, -170], [-36, -170]], species: "oak", density: 0.28, seed: 7 },
    { pts: [[36, 10], [70, 10], [70, -170], [36, -170]], species: "eucalyptus", density: 0.32, seed: 8 },
    { pts: [[-30, -160], [30, -160], [30, -190], [-30, -190]], species: "oak", density: 0.24, seed: 9 },
  ],
  specimens: [{ x: -22, z: -150, species: "oak", size: 1.3 }],
  green: {
    x: 1,
    z: -137,
    rx: 15,
    rz: 12.5,
    rot: 0.08,
    fringe: 1.5,
    tilt: [0, -0.006],
    tiers: [{ dir: [0, -1], at: -1, h: 0.22, w: 7 }],
    mounds: [],
  },
  pins: [
    [-1, -129],
    [-5, -142.5],
    [7, -143],
  ],
};

const longValley: Hole = {
  id: "s3",
  name: "Long Valley",
  par: 5,
  length: 510,
  note: "Dogleg left round the oaks. Cut the corner for a long iron in; the lake guards the right of the green.",
  bearing: 0.6,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -240],
    [-60, -330],
    [-98, -414],
    [-110, -440],
  ],
  fairway: [0, 22, 19, 16, 0],
  firstCut: 2.5,
  bounds: 48,
  sides: { left: "deep", right: "deep" },
  base: { seed: 37, amp: 0.55, rise: [6, 3.4, 2.2, 1.2, 1] },
  shapes: [
    { k: "mound", x: 38, z: -170, r: 16, h: 1.5 },
    { k: "mound", x: -10, z: -360, r: 10, h: 0.8 },
  ],
  walls: [],
  bunkers: [
    { x: -21, z: -258, rx: 7, rz: 4, rot: 0.6, depth: 0.7, lip: 0.3 },
    { x: -129, z: -425, rx: 6, rz: 4, rot: -0.4, depth: 0.8, lip: 0.4 },
    { x: -97, z: -410, rx: 5, rz: 3.5, rot: 0.4, depth: 0.8, lip: 0.35 },
  ],
  water: [
    {
      pts: [
        [-89, -441],
        [-80, -431],
        [-66, -435],
        [-60, -451],
        [-68, -467],
        [-84, -469],
        [-91, -457],
      ],
    },
  ],
  penalty: [],
  paths: [
    {
      pts: [
        [10, 5],
        [34, -60],
        [38, -230],
        [-20, -350],
        [-70, -470],
      ],
    },
  ],
  rocks: [],
  trees: [
    { pts: [[-18, -170], [-58, -190], [-96, -300], [-70, -322], [-26, -266]], species: "oak", density: 0.17, seed: 11 },
    { pts: [[-40, 0], [-90, 0], [-100, -160], [-48, -160]], species: "oak", density: 0.24, seed: 12 },
    { pts: [[44, -20], [84, -20], [84, -300], [40, -300]], species: "eucalyptus", density: 0.28, seed: 13 },
    { pts: [[-140, -380], [-180, -380], [-180, -500], [-140, -500]], species: "oak", density: 0.28, seed: 14 },
  ],
  specimens: [
    { x: -36, z: -232, species: "oak", size: 1.35 },
    { x: -52, z: -270, species: "oak", size: 1.3 },
  ],
  green: {
    x: -110,
    z: -440,
    rx: 12,
    rz: 15,
    rot: 0.42,
    fringe: 1.6,
    tilt: [0.009, 0.004],
    tiers: [],
    mounds: [{ x: -106, z: -452, r: 6, h: 0.1 }],
  },
  pins: [
    [-110, -437],
    [-114, -446],
    [-103, -447],
  ],
};

const sandstone: Hole = {
  id: "s4",
  name: "Sandstone",
  par: 4,
  length: 385,
  note: "Uphill dogleg right. Cross bunkers at 230; the crowned green sheds long shots off the back.",
  bearing: 1.2,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -200],
    [40, -300],
    [62, -339],
  ],
  fairway: [0, 21, 16, 0],
  firstCut: 2.5,
  bounds: 42,
  sides: { left: "deep", right: "deep" },
  base: { seed: 41, amp: 0.38, rise: [0, 2.6, 5.6, 7] },
  shapes: [{ k: "mound", x: -32, z: -120, r: 14, h: 1.2 }],
  walls: [],
  bunkers: [
    { x: -9, z: -208, rx: 8, rz: 3.4, rot: 0.1, depth: 0.8, lip: 0.35 },
    { x: 11, z: -214, rx: 7, rz: 3.2, rot: -0.15, depth: 0.8, lip: 0.35 },
    { x: 82.5, z: -333, rx: 4, rz: 7, rot: 0.3, depth: 0.9, lip: 0.4 },
    { x: 46, z: -356, rx: 6, rz: 3.5, rot: 0.5, depth: 0.8, lip: 0.3 },
  ],
  water: [],
  penalty: [],
  paths: [
    {
      pts: [
        [-10, 5],
        [-34, -80],
        [-30, -220],
        [20, -340],
      ],
    },
  ],
  rocks: [],
  trees: [
    { pts: [[30, -150], [80, -150], [100, -260], [60, -260]], species: "eucalyptus", density: 0.15, seed: 15 },
    { pts: [[-36, 0], [-80, 0], [-80, -330], [-36, -330]], species: "oak", density: 0.24, seed: 16 },
    { pts: [[30, -360], [100, -360], [100, -390], [30, -390]], species: "oak", density: 0.24, seed: 17 },
  ],
  green: {
    x: 62,
    z: -339,
    rx: 12,
    rz: 13,
    rot: -0.38,
    fringe: 1.6,
    tilt: [0, 0],
    tiers: [],
    mounds: [{ x: 62, z: -339, r: 16, h: 0.3 }],
  },
  pins: [
    [61, -338],
    [59, -341],
    [64.5, -341.5],
  ],
};

const eucalyptus: Hole = {
  id: "s5",
  name: "Eucalyptus",
  par: 3,
  length: 185,
  note: "Drops 12 metres off the hill, open to the wind. A wide, shallow green with sand front and back.",
  bearing: 0,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -60],
    [0, -169],
  ],
  fairway: [0, 0, 0],
  firstCut: 2,
  bounds: 42,
  sides: { left: "deep", right: "deep" },
  base: { seed: 53, amp: 0.6, rise: [12, 9.5, 0] },
  shapes: [],
  walls: [],
  bunkers: [
    { x: -6, z: -153.5, rx: 9, rz: 2.8, rot: 0.05, depth: 0.8, lip: 0.4 },
    { x: 10, z: -154, rx: 5.5, rz: 2.5, rot: -0.1, depth: 0.8, lip: 0.4 },
    { x: 1, z: -184.5, rx: 13, rz: 3, rot: 0, depth: 0.7, lip: 0.3 },
  ],
  water: [],
  penalty: [],
  paths: [
    {
      pts: [
        [-9, 4],
        [-30, -60],
        [-30, -170],
      ],
    },
  ],
  rocks: [],
  trees: [
    { pts: [[-44, 10], [-80, 10], [-80, -200], [-44, -200]], species: "eucalyptus", density: 0.24, seed: 19 },
    { pts: [[44, 10], [80, 10], [80, -200], [44, -200]], species: "eucalyptus", density: 0.24, seed: 20 },
  ],
  green: {
    x: 0,
    z: -169,
    rx: 19,
    rz: 9.5,
    rot: 0,
    fringe: 1.5,
    tilt: [0.004, -0.008],
    tiers: [],
    mounds: [],
  },
  pins: [
    [0, -168],
    [-10, -170],
    [12, -171],
  ],
};

const homecoming: Hole = {
  id: "s6",
  name: "Homecoming",
  par: 4,
  length: 300,
  note: "Drivable. A pond short left, out of bounds right, and a bowl green that gathers the ball.",
  bearing: -0.4,
  tee: [0, 0],
  line: [
    [0, 0],
    [0, -150],
    [-6, -240],
    [-10, -274],
  ],
  fairway: [0, 17, 14.5, 0],
  firstCut: 2.5,
  bounds: 32,
  sides: { left: "deep", right: "ob" },
  base: { seed: 61, amp: 0.5, rise: [2.5, 1.6, 0.6, 0.4] },
  shapes: [],
  walls: [],
  bunkers: [
    { x: 6, z: -287, rx: 5, rz: 3, rot: 0.4, depth: 0.8, lip: 0.35 },
    { x: 9, z: -258, rx: 4, rz: 5.5, rot: -0.3, depth: 0.9, lip: 0.4 },
    { x: 12, z: -205, rx: 7, rz: 3.5, rot: 0.2, depth: 0.8, lip: 0.3 },
  ],
  water: [
    {
      pts: [
        [-31, -230],
        [-19, -236],
        [-18, -247],
        [-25, -254],
        [-41, -254],
        [-49, -242],
        [-43, -230],
      ],
    },
  ],
  penalty: [],
  paths: [
    {
      pts: [
        [-10, 5],
        [-38, -70],
        [-44, -200],
        [-40, -290],
      ],
    },
  ],
  rocks: [],
  trees: [
    { pts: [[-40, 0], [-80, 0], [-80, -300], [-44, -300]], species: "oak", density: 0.28, seed: 23 },
    { pts: [[-40, -300], [30, -300], [30, -330], [-40, -330]], species: "oak", density: 0.21, seed: 24 },
  ],
  specimens: [{ x: 22, z: -150, species: "eucalyptus", size: 1.2 }],
  green: {
    x: -10,
    z: -274,
    rx: 13,
    rz: 13,
    rot: 0,
    fringe: 1.6,
    tilt: [0, 0],
    tiers: [],
    mounds: [],
    bowl: 0.06,
  },
  pins: [
    [-10, -273],
    [-15.5, -279],
    [-4.5, -280.5],
  ],
};

export const FOOTHILLS_HOLES: Hole[] = [arboretum, dish, longValley, sandstone, eucalyptus, homecoming].map((h) => ({
  ...h,
  frame: h.frame ?? (["oak", "oak", "eucalyptus"] as const),
}));

export const THE_FOOTHILLS: Course = {
  id: "stanford",
  name: "The Foothills",
  tuning: FOOTHILLS,
  holes: FOOTHILLS_HOLES,
};
