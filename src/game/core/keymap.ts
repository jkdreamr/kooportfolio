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

/**
 * Local versus: two players on one laptop keyboard, side by side. By
 * `KeyboardEvent.code` (physical position: Left/Right Shift differ, AZERTY
 * keeps the shape). Player 1 owns the left half and Space, Player 2 the
 * right half and Enter; the 6/T-Y/G-H/B-N middle is a buffer. The first
 * code of each button is the one legends show; the rest are aliases on
 * another part of the key matrix (cheap keyboards drop some combinations).
 */
export type PadButton = "up" | "down" | "left" | "right" | "a" | "b" | "prev" | "next" | "pick";
export type PadMap = Readonly<Record<PadButton, readonly string[]>>;
export const LOCAL_KEYS: readonly [PadMap, PadMap] = [
  {
    up: ["KeyW"],
    down: ["KeyS"],
    left: ["KeyA"],
    right: ["KeyD"],
    a: ["Space", "KeyF"],
    b: ["ShiftLeft", "KeyG"],
    prev: ["KeyQ"],
    next: ["KeyE"],
    pick: ["Digit1", "Digit2", "Digit3", "Digit4"],
  },
  {
    up: ["ArrowUp"],
    down: ["ArrowDown"],
    left: ["ArrowLeft"],
    right: ["ArrowRight"],
    a: ["Enter", "KeyK"],
    b: ["ShiftRight", "Semicolon"],
    prev: ["KeyJ"],
    next: ["KeyL"],
    pick: ["KeyU", "KeyI", "KeyO", "KeyP"],
  },
];
export type LocalGame = "badminton" | "basketball" | "banner-rush" | "football";
/** The buttons each game binds (a test proves no code is bound twice in one game). */
export const LOCAL_USES: Readonly<Record<LocalGame, readonly PadButton[]>> = {
  badminton: ["up", "down", "left", "right", "a", "prev", "next", "pick"],
  basketball: ["up", "down", "left", "right", "a", "b"],
  "banner-rush": ["up", "down", "left", "right", "a", "prev", "next", "pick"],
  football: ["up", "down", "left", "right", "a", "b", "pick"],
};
