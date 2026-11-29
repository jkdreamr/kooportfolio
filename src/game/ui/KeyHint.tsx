import { glyph, useWalkHand, type Action } from "../core/keymap";

/** A key chip for an action, following the hand the visitor walks with. */
export function KeyHint({ action }: { action: Action }) {
  return <kbd>{glyph(action, useWalkHand((s) => s.arrows))}</kbd>;
}
