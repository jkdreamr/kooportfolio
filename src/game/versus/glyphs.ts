/**
 * Key cap labels for `event.code`s: US labels, replaced by the visitor's own
 * layout where the browser can tell (Chromium's keyboard.getLayoutMap), so
 * an AZERTY keyboard shows Z Q S D for the same four keys.
 */
import { LOCAL_KEYS, type PadButton } from "../core/keymap";

const SYMBOL: Record<string, string> = {
  Space: "Space",
  Enter: "Enter",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Semicolon: ";",
};
const layout = new Map<string, string>();

export function glyph(code: string): string {
  const own = layout.get(code);
  if (own) return own.toUpperCase();
  if (SYMBOL[code]) return SYMBOL[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return code;
}

/** Reads the real layout once (Chromium only); resolves either way. */
export async function loadLayout(): Promise<void> {
  const kb = (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard;
  try {
    const map = await kb?.getLayoutMap?.();
    map?.forEach((label, code) => {
      if (/^(Key|Digit)|^Semicolon$/.test(code) && label.trim()) layout.set(code, label);
    });
  } catch {
    /* US labels */
  }
}

/** The shown key of a button (its first code), or the move cluster. */
export function keyLabel(player: 0 | 1, button: PadButton | "move", index = 0): string {
  const m = LOCAL_KEYS[player];
  if (button === "move") return player === 0 ? ["up", "left", "down", "right"].map((b) => glyph(m[b as PadButton][0])).join("") : "Arrows";
  return glyph(m[button][index]);
}
/** "Space or F": the shown key and its alias. */
export function withAlias(player: 0 | 1, button: PadButton): string {
  const [first, alias] = LOCAL_KEYS[player][button];
  return alias ? `${glyph(first)} or ${glyph(alias)}` : glyph(first);
}

const RIVALS = ["#c8892c", "#7a5aa6"] as const;
const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** Player 2's colour: ochre, or heather beside an ochre-ish Player 1
 * (the same rule as Banner Rush's rivalColour; a test keeps them equal). */
export function p2Colour(p1: string) {
  const [r, g, b] = rgb(p1);
  const [x, y, z] = rgb(RIVALS[0]);
  return Math.hypot(r - x, g - y, b - z) >= 110 ? RIVALS[0] : RIVALS[1];
}
