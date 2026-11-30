import type { Pose } from "./locomotion";

/**
 * A hook for scripted player poses (the workout yard): while `override` is
 * set, the player's Character runs it on each frame's gait pose before
 * drawing, so a mini-game can hang the avatar from a bar or lay it on a mat
 * without its own figure. Must not allocate; clear it when done.
 */
export const playerPose: {
  override: ((pose: Pose) => void) | null;
  /** Where the head looks, relative to the facing (the walk rig sets it). */
  look: { yaw: number; pitch: number } | null;
} = {
  override: null,
  look: null,
};
