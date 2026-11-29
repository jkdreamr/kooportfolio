import { create } from "zustand";

/**
 * The one keymap. WASD walks; the right hand acts from J K L: K uses, U drops,
 * J / L turn the camera or pick an in-game left / right, U I O pick 1-2-3.
 * E, Q and the digits stay as aliases (the arrow-key walker's left hand).
 * Keys are lower-case `KeyboardEvent.key`, as core/input's `keys` holds them.
 * A key set is plain data so per-player sets (local versus) can sit beside
 * this one and go through the same `is` / `held`.
 */
export const KEYMAP = {
  up: ["w", "arrowup"],
  down: ["s", "arrowdown"],
  left: ["a", "arrowleft"],
  right: ["d", "arrowright"],
  sprint: ["shift"],
  act: [" "],
  interact: ["k", "e"],
  drop: ["u", "q"],
  /** Always turn (walk and village view). */
  lookLeft: ["j"],
  lookRight: ["l"],
  /** Turn the village view only while they have no other job there. */
  lookLeftFree: ["q"],
  lookRightFree: ["e"],
  optionPrev: ["j", "q"],
  optionNext: ["l", "e"],
  pick1: ["u", "1"],
  pick2: ["i", "2"],
  pick3: ["o", "3"],
} as const;
export type Action = keyof typeof KEYMAP;
/** Keys that turn the walk view: the right hand's J/L. Q/E stay off there,
 * out of reach beside WASD; they remain the village view's alias. */
export const WALK_LOOK_KEYS = { left: KEYMAP.lookLeft, right: KEYMAP.lookRight };
export type KeySet = Record<Action, readonly string[]>;

export const is = (a: Action, key: string, map: KeySet = KEYMAP) =>
  map[a].includes(key.toLowerCase());
export const held = (a: Action, down: Set<string>, map: KeySet = KEYMAP) =>
  map[a].some((k) => down.has(k));

/** Which keys walk: chips show K/U/J/L to a WASD walker and the old E/Q to
 * an arrow walker (the last entry). Set by core/input only on a change. */
export const useWalkHand = create(() => ({ arrows: false }));

const NAMES: Record<string, string> = { " ": "Space", shift: "Shift", enter: "Enter" };
export function glyph(a: Action, arrows = useWalkHand.getState().arrows, map: KeySet = KEYMAP) {
  const k = map[a][arrows ? map[a].length - 1 : 0];
  return NAMES[k] ?? k.toUpperCase();
}
