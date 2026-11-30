/**
 * The walk view's look preferences, kept in their own key (like sound),
 * separate from the save. The live object is mutated in place: the drag and
 * the walk rig read it every event / frame; settings write it.
 */
export const LOOK_KEY = "joshua-exe-look-v1";
/** auto: the camera follows behind by itself, two fingers / a drag look
 * around; follow: the view also turns toward a parked cursor while keys walk
 * ("steer with the mouse"); lock: a click captures the pointer (Esc
 * releases). An old stored "drag" reads as auto. */
export type LookMode = "auto" | "follow" | "lock";
/** Owner's decision point (reversed from "follow" in PLAN_WALKVIEW2: a free
 * cursor and an auto camera; Follow stays in Settings). */
export const DEFAULT_LOOK_MODE: LookMode = "auto";
/** `behind`: the camera comes round behind the travel direction by itself. */
export type LookPrefs = { mode: LookMode; sensitivity: number; invert: boolean; behind: boolean };
export const defaultLookPrefs = (): LookPrefs => ({
  mode: DEFAULT_LOOK_MODE,
  sensitivity: 1,
  invert: false,
  behind: true,
});
export const lookPrefs: LookPrefs = defaultLookPrefs();
