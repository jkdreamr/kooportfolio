/**
 * Two players' keys from one keyboard, by `event.code`. Pure apart from the
 * event target it listens on, so tests feed it synthetic events.
 *
 * - Capture phase on `target`, so the single-player handlers (core/input,
 *   a scene's own keydown) never see a bound key while `capturing()` is true.
 * - Edges (A down/up, B down, prev/next, pick) wait for the next `read` of
 *   that player, at most TAP_MS: a tap shorter than a sim step still counts,
 *   a stale one (after a pause) does not.
 * - Two-Shift repair: a keydown that says Shift is not down clears both
 *   Shifts (Windows drops one Shift's keyup while the other is held).
 */
import { LOCAL_KEYS, type PadButton } from "../core/keymap";
import type { Pad } from "../core/localVersus";

export const TAP_MS = 120;
const BUTTONS: readonly PadButton[] = ["up", "down", "left", "right", "a", "b", "prev", "next", "pick"];

type Bound = { player: 0 | 1; button: PadButton; index: number };
const BOUND = new Map<string, Bound>();
for (const player of [0, 1] as const)
  for (const button of BUTTONS)
    LOCAL_KEYS[player][button].forEach((code, index) => BOUND.set(code, { player, button, index }));
export const boundCode = (code: string) => BOUND.get(code);

type Edges = { aDown: number; aUp: number; bDown: number; prev: number; next: number; pick: number; pickAt: number };
const noEdges = (): Edges => ({ aDown: -1, aUp: -1, bDown: -1, prev: -1, next: -1, pick: -1, pickAt: -1 });
const reset = (e: Edges) => {
  e.aDown = e.aUp = e.bDown = e.prev = e.next = e.pick = e.pickAt = -1;
};

export type LocalInput = ReturnType<typeof createLocalInput>;

export function createLocalInput(
  target: EventTarget,
  opts: { capturing?: (e: KeyboardEvent) => boolean; now?: () => number; onChange?: () => void } = {},
) {
  const now = opts.now ?? (() => performance.now());
  const held = new Set<string>();
  const edges: [Edges, Edges] = [noEdges(), noEdges()];
  const capturing = opts.capturing ?? (() => true);
  const isHeld = (player: 0 | 1, button: PadButton) => LOCAL_KEYS[player][button].some((c) => held.has(c));
  const changed = () => opts.onChange?.();

  const down = (ev: Event) => {
    const e = ev as KeyboardEvent;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (!e.shiftKey && (held.delete("ShiftLeft") || held.delete("ShiftRight"))) changed();
    const b = BOUND.get(e.code);
    if (!b || !capturing(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || held.has(e.code)) return;
    const wasA = isHeld(b.player, "a"),
      wasB = isHeld(b.player, "b");
    held.add(e.code);
    const t = now(),
      ed = edges[b.player];
    if (b.button === "a" && !wasA) ed.aDown = t;
    else if (b.button === "b" && !wasB) ed.bDown = t;
    else if (b.button === "prev") ed.prev = t;
    else if (b.button === "next") ed.next = t;
    else if (b.button === "pick") {
      ed.pick = b.index;
      ed.pickAt = t;
    }
    changed();
  };
  const up = (ev: Event) => {
    const e = ev as KeyboardEvent;
    const b = BOUND.get(e.code);
    if (!b) return;
    const had = held.delete(e.code);
    if (capturing(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (had && b.button === "a" && !isHeld(b.player, "a")) edges[b.player].aUp = now();
    if (had) changed();
  };
  const clear = () => {
    held.clear();
    reset(edges[0]);
    reset(edges[1]);
    changed();
  };
  const fresh = (t: number, at: number) => at >= 0 && t - at <= TAP_MS;

  target.addEventListener("keydown", down, true);
  target.addEventListener("keyup", up, true);
  target.addEventListener("blur", clear);

  return {
    held: held as ReadonlySet<string>,
    /** Fills `out` for `player` and consumes that player's edges. */
    read(player: 0 | 1, out: Pad): Pad {
      let x = Number(isHeld(player, "right")) - Number(isHeld(player, "left"));
      let y = Number(isHeld(player, "down")) - Number(isHeld(player, "up"));
      if (x && y) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      out.x = x;
      out.y = y;
      out.a = isHeld(player, "a");
      out.b = isHeld(player, "b");
      const t = now(),
        ed = edges[player];
      out.aDown = fresh(t, ed.aDown);
      out.aUp = fresh(t, ed.aUp);
      out.bDown = fresh(t, ed.bDown);
      out.prev = fresh(t, ed.prev);
      out.next = fresh(t, ed.next);
      out.pick = fresh(t, ed.pickAt) ? ed.pick : -1;
      reset(ed);
      return out;
    },
    isHeld,
    /** Drops held keys and pending edges (blur, pause, a new match). */
    clear,
    /** Drops pending edges only (start of play: the ready holds are not presses). */
    flush() {
      reset(edges[0]);
      reset(edges[1]);
    },
    dispose() {
      target.removeEventListener("keydown", down, true);
      target.removeEventListener("keyup", up, true);
      target.removeEventListener("blur", clear);
      held.clear();
    },
  };
}
