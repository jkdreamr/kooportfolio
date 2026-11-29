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
    { pts: [[-44, 10], [-90, 10], [-92, -360], [-46, -360]], species: "oak", density: 0.42, seed: 3 },
    { pts: [[44, -10], [80, -10], [80, -350], [46, -350]], species: "eucalyptus", density: 0.5, seed: 4 },
    { pts: [[-40, -335], [40, -335], [40, -380], [-40, -380]], species: "oak", density: 0.35, seed: 5 },
  ],
  specimens: [
    { x: -27, z: -226, species: "oak", size: 1.25 },
    { x: 22, z: -340, species: "oak", size: 1.15 },
  ],
  green: {
    x: 0,
    z: -311,
    rx: 13,
    rz: 16,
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

export const FOOTHILLS_HOLES: Hole[] = [arboretum];

export const THE_FOOTHILLS: Course = {
  id: "stanford",
  name: "The Foothills",
  tuning: FOOTHILLS,
  holes: FOOTHILLS_HOLES,
};
