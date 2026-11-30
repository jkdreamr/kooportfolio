import type { Solid } from "./life/kit";
import { roomFor } from "../core/room";
import { THEATER_SEAT_X, THEATER_SEAT_Z } from "../core/theaterScreen";
import { gymSolids } from "../core/gymStations";
import { COGNITION_OFFICE_WALL } from "../core/houseRooms";

/**
 * Floor footprints of the big furniture the per-room components draw outside
 * the room-life kits (KitchenInterior, GoInterior, WritingInterior, the
 * picture house, the Hoover vault, the Beat and Math labs, the gym). Each is
 * the visible footprint, unpadded (houseRooms pads it by the avatar's radius);
 * numbers mirror what the component draws. Low stages and rugs the room's
 * game is played on stay walkable.
 */
const box = (x: number, z: number, w: number, d: number, turn = 0): Solid => ({ x, z, hw: w / 2, hd: d / 2, turn });
/** InteriorProps' Plant pots and Stools (0.7 and 0.86 across). */
const pot = (x: number, z: number) => box(x, z, 0.7, 0.7);
const stool = (x: number, z: number) => box(x, z, 0.86, 0.86);
/** A DiningSet's four stools round its table at (x, z). */
const diningStools = (x: number, z: number) => [stool(x + 2.1, z), stool(x - 2.1, z), stool(x, z + 2.1), stool(x, z - 2.1)];

export function roomFurnitureSolids(scene: string): Solid[] {
  const room = roomFor(scene);
  const back = -room.depth / 2,
    left = -room.width / 2;
  // Interior.tsx's flower pots in the front corners of every hall.
  const corners = ["theater", "stadium", "townhall"].includes(scene)
    ? []
    : [-1, 1].map((side) => pot(side * (room.width / 2 - 2.5), room.depth / 2 - 2.5));
  return [...corners, ...ownFurniture(scene, room, back, left)];
}

function ownFurniture(scene: string, room: ReturnType<typeof roomFor>, back: number, left: number): Solid[] {
  switch (scene) {
    case "kitchen": {
      const backWall = back + 0.5,
        leftWall = left + 0.5;
      return [
        box(leftWall + 4.5, backWall + 1, 4.16, 1.4), // pantry cabinet, back left
        box(leftWall + 0.9, -4.7, 3.46 * 1.3, 1.4 * 1.3, Math.PI / 2), // sink counter
        box(-leftWall - 4, backWall + 1, 4.06, 1.4), // cabinet, back right
        box(5.8, backWall + 1.2, 2.7 * 1.3, 1.75 * 1.3), // the stove
        box(-1.8, -4, 3.9 * 1.45, 1.95 * 1.45), // prep island
        box(8.8, -3.5, 1.7 * 1.2, 2.45 * 1.2), // pass table
        box(-9.1, 0.5, 1.14, 1.14), // barrel
        box(leftWall + 0.5, -12.5, 3.6, 0.9, Math.PI / 2), // supply racks
        box(-leftWall - 0.5, -7.5, 3.6, 0.9, -Math.PI / 2),
        box(0, 2.4, 15.2, 1.65), // the long service counter
        box(-12.4, 12, 2.84, 2.84), // round dining tables
        box(12.4, 12, 2.84, 2.84),
        ...diningStools(-12.4, 12),
        ...diningStools(12.4, 12),
        box(-6, 14.4, 4.46, 2.2), // two-top tables by the door, and their stools
        box(6, 14.4, 4.46, 2.2),
        box(8.8, -1.1, 1.03, 1.03), // the pass table's stool
        pot(9.2, 9),
        pot(-15.3, 17.4),
        pot(15.3, 17.4),
      ];
    }
    case "go":
      return [
        box(-1.5, -3, 5.5, 5.5), // the big board table
        box(-1.5, -7, 2.4, 1.9), // the players' cushions
        box(-1.5, 1, 2.4, 1.9),
        box(-5.2, -1.7, 1.48, 1.48), // stone bowls
        box(2.2, -4.5, 1.48, 1.48),
        box(4.7, -10.7, 6.5, 1.65), // tea counter
        box(-7.2, -11.58, 3.1, 0.66), // the lattice screens
        box(-3.8, -11.58, 3.1, 0.66),
      ];
    case "writing":
      return [
        box(-6.3, -11.35, 5.95, 1.7), // library shelves
        box(6.3, -11.35, 5.95, 1.7),
        box(0, -4, 6.8, 3.15), // the writing desk
        box(0, -7.5, 2.4, 2.4, Math.PI), // reading chairs
        box(-7.2, 0.5, 2.4, 2.4, 0.6),
        box(-4.5, 4.8, 2.4, 2.4, 2.4),
        box(-7, 4, 2, 2), // lamp table
        pot(8.5, -6.5),
        pot(-9, 7.5),
      ];
    case "theater": {
      const rows = [-5.2, -1.6, 2, THEATER_SEAT_Z];
      const blockX = (5.8 + 7.5 + THEATER_SEAT_X) / 3;
      return [
        box(0, -9.7, 19.5, 3.3), // the stage under the screen
        // Seat rows: left, middle and right blocks, the aisles between clear.
        ...rows.flatMap((z) => [
          box(-blockX, z + 0.1, 7.5 - THEATER_SEAT_X + 0.95, 1),
          box(blockX, z + 0.1, 7.5 - THEATER_SEAT_X + 0.95, 1),
        ]),
      ];
    }
    case "secret":
      return [
        // The stash's dais is already a partition (core/houseRooms).
        box(-6.2, -6, 3.2, 1.6, 0.2), // platinum display
        box(6.8, -7, 2.2, 1.5), // writing desk
      ];
    case "music":
      return [
        box(-7.7, -8, 2.7, 2), // stage speakers
        box(7.7, -8, 2.7, 2),
        box(left + 2, back + 3, 2.7, 2), // corner speakers
        box(-left - 2, back + 3, 2.7, 2),
        box(left + 2.2, -0.4, 4.4, 1.7, Math.PI / 2), // mixing desk
        box(-left - 2.5, 0.8, 1, 1), // the mic stand's base
        stool(left + 4.2, -0.4), // the mixing desk's stool
        pot(left + 2, 8),
        pot(-left - 2, 8),
      ];
    case "math": {
      const rear = back + 0.8;
      return [
        box(left + 3, rear + 3, 3.5, 3.2), // proof machines
        box(-left - 3, rear + 3, 3.5, 3.2),
        box(0, rear, 7.3, 0.5), // chalk wall
        box(-left - 2.7, 0.2, 3.2, 3.2), // orbit sculpture
        box(left + 2.7, 1, 2.5, 3.6), // study table
        stool(left + 2.7, 3.7),
        pot(left + 2, 8),
        pot(-left - 2, 8),
      ];
    }
    case "kappa":
      return [
        // HouseInterior: the dining sets, the barrel, the plants; the
        // blackjack table's two stools (BlackjackTable, as measured).
        box(12.3, -12.5, 2.84, 2.84),
        box(12.4, 12.6, 2.84, 2.84),
        ...diningStools(12.3, -12.5),
        ...diningStools(12.4, 12.6),
        box(-8.7, 2.2, 1.14, 1.14),
        box(6, 6, 3.15, 5.9), // the pong table (PongTable, at rest)
        box(-1.2, -3.2, 5.04, 3.57), // the blackjack table (scaled 1.4)
        box(-2.67, -0.4, 1.2, 1.2),
        box(0.27, -5.86, 1.2, 1.2),
        pot(9.5, 8),
        pot(-15.4, -17.8),
        pot(-15.1, 17.5),
        pot(15.1, 17.5),
      ];
    case "boathouse":
      // Interior.tsx: the standing oars, the bench, the work shelf.
      return [box(-2.6, -5.5, 1.6, 0.4), box(3.3, -3.07, 1.7, 0.8), box(3.4, -5.3, 2.2, 1)];
    case "cognition": {
      // CognitionGym: the twin desks before its wall and their benches,
      // the shelf, the pot and the drum stool.
      const { x, z } = COGNITION_OFFICE_WALL;
      return [
        ...[-2.05, 2.05].flatMap((dx) => [box(x + dx, z + 1.55, 3.55, 1.65), box(x + dx, z + 2.59, 1.7, 0.8)]),
        box(-4.75, -0.1, 0.7, 4.1),
        pot(4.4, -4.5),
        box(3.8, 0.9, 1.2, 1.2),
      ];
    }
    case "badminton":
      return [
        // BadmintonGym: the stepped bleachers, the pillar plinths, the desk.
        ...[-1, 1].flatMap((side) => [
          box(side * 13.15, -2.6, 3.2, 8.4),
          ...[-16.4, -8.2, 0, 8.2, 16.2].map((z) => box(side * 15.7, z, 1.2, 1.2)),
        ]),
        box(-13.5, 9.7, 4, 1.35),
        // BadmintonCourt: the net posts' feet, the two benches, the table.
        box(-5.81, -2.8, 0.95, 0.98),
        box(5.81, -2.8, 0.95, 0.98),
        box(-10.5, -5, 1, 3.6),
        box(10.5, -5, 1, 3.6),
        box(-10.5, 7.7, 1.48, 1.18),
      ];
    case "gym":
      // The equipment (scenes/gym), one footprint list with its stations.
      return gymSolids();
    default:
      return [];
  }
}
