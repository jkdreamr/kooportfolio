/**
 * Sitting down: every outdoor bench and picnic table (and, through the room
 * kits, the indoor seats) can be sat on. One player seat at a time; the
 * Walker holds the avatar on it and eases the sit pose and camera, any step
 * stands back up.
 *
 * Seat data mirrors what is drawn (Models.Bench, the picnic tables in
 * CommunityScenery, CampusDistrictArt's stone benches, the Korea park
 * benches, the hill's summit bench): a seat point, the top of the seat and
 * the heading the sitter faces. The seat lists themselves live in
 * seatPlaces.ts (loaded with the hub's outdoor life).
 */
import { HIP } from "../world/character/skeleton";

export type Seat = {
  id: string;
  label: string;
  x: number;
  z: number;
  /** Top of the seat surface (world y). */
  top: number;
  /** Heading the sitter faces (as runtime.heading). */
  face: number;
};

/** The player's seat, read by the Walker (position, height, camera) and
 * the avatar (pose). `blend` eases 0 → 1 as the player sits. */
export const playerSeat = {
  seat: null as Seat | null,
  blend: 0,
  /** A seat taken indoors through a room kit: only the pose comes from here. */
  indoor: false,
  /** That kit seat (RoomLife writes it): prop id, scale, SeatLift's lift. */
  kitSeat: null as { id: string; scale: number; lift: number } | null,
  /** When the player sat (performance.now ms), for the ambient beat. */
  since: 0,
  /** Where standing up from this seat lands (set by whoever seated you). */
  stand: null as (() => [number, number]) | null,
};

/** Player avatar scale (Hub's Walker draws Character at 0.65). */
const PLAYER_SCALE = 0.65;
/** Avatar root height that puts a seated player's hips on a seat top (the
 * same fit VillageNpcs uses for seated villagers). */
export function seatedRootY(top: number) {
  return 0.2 + top + 0.04 - (HIP * PLAYER_SCALE - 0.008);
}

/** The seated pelvis's depth below its hip joint: the hip joint rests this
 * far above the seat top. */
export const SEAT_HIP = 0.1;
/** A seat this low (the Hangang picnic stools) is sat on knees-up. */
export const LOW_SEAT = 0.45;
/** Root height that rests a seated figure drawn at `scale` (the player
 * 0.65, villagers 0.67) on a seat top: the rig drops its body 0.02 when
 * seated (core of solveJoints), then the pelvis sits on the seat. */
export function sitRootY(top: number, scale = PLAYER_SCALE) {
  return top + SEAT_HIP - (HIP - 0.02) * scale;
}

/** Ease for the sit blend: about 0.35 s to settle, no overshoot. */
export function stepSeatBlend(dt: number) {
  const target = playerSeat.seat || playerSeat.indoor ? 1 : 0;
  playerSeat.blend = target + (playerSeat.blend - target) * Math.exp(-9 * dt);
  if (Math.abs(playerSeat.blend - target) < 0.002) playerSeat.blend = target;
  return playerSeat.blend;
}

export function sitOn(seat: Seat, stand: () => [number, number]) {
  playerSeat.seat = seat;
  playerSeat.stand = stand;
  playerSeat.since = performance.now();
}
