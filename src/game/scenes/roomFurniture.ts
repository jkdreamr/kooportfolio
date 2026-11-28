import type { Solid } from "./life/kit";
import { roomFor } from "../core/room";
import { THEATER_SEAT_X, THEATER_SEAT_Z } from "../core/theaterScreen";

/**
 * Floor footprints of the big furniture the per-room components draw outside
 * the room-life kits (KitchenInterior, GoInterior, WritingInterior, the
 * picture house, the Hoover vault, the Beat and Math labs, the gym). Each is
 * the visible footprint, unpadded (houseRooms pads it by the avatar's radius);
 * numbers mirror what the component draws. Low stages and rugs the room's
 * game is played on stay walkable.
 */
const box = (x: number, z: number, w: number, d: number, turn = 0): Solid => ({ x, z, hw: w / 2, hd: d / 2, turn });

export function roomFurnitureSolids(scene: string): Solid[] {
  const room = roomFor(scene);
  const back = -room.depth / 2,
    left = -room.width / 2;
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
        box(-6, 14.4, 3.2, 2.2), // two-top tables by the door
        box(6, 14.4, 3.2, 2.2),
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
      ];
    case "math": {
      const rear = back + 0.8;
      return [
        box(left + 3, rear + 3, 3.5, 3.2), // proof machines
        box(-left - 3, rear + 3, 3.5, 3.2),
        box(0, rear, 7.3, 0.5), // chalk wall
        box(-left - 2.7, 0.2, 3.2, 3.2), // orbit sculpture
        box(left + 2.7, 1, 2.5, 3.6), // study table
      ];
    }
    case "gym":
      return [
        box(0, -2.3, 4.4, 3), // bench press, rack and plates
        box(-4.1, -2.6, 1.1, 3.2), // dumbbell racks
        box(4.1, -2.6, 1.1, 3.2),
        box(0, -5.65, 6.6, 0.3), // mirror wall
      ];
    default:
      return [];
  }
}
