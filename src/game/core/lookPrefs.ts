/**
 * The walk view's look preferences, kept in their own key (like sound),
 * separate from the save. The live object is mutated in place: the drag and
 * the walk rig read it every event / frame; settings write it.
 */
export const LOOK_KEY = "joshua-exe-look-v1";
/** follow: the view turns toward the cursor (no capture); drag: only drags
 * turn it; lock: a click captures the pointer (Esc releases). */
export type LookMode = "follow" | "drag" | "lock";
/** Owner's decision point: the view turns toward the cursor by default. */
export const DEFAULT_LOOK_MODE: LookMode = "follow";
export type LookPrefs = { mode: LookMode; sensitivity: number; invert: boolean };
export const defaultLookPrefs = (): LookPrefs => ({
  mode: DEFAULT_LOOK_MODE,
  sensitivity: 1,
  invert: false,
});
export const lookPrefs: LookPrefs = defaultLookPrefs();
