import { describe, expect, it, vi } from "vitest";
import { LOCAL_KEYS, LOCAL_USES, type LocalGame, type PadButton } from "../src/game/core/keymap";
import { freshPad } from "../src/game/core/localVersus";
import { createLocalInput, TAP_MS } from "../src/game/versus/localInput";
import { glyph, p2Colour } from "../src/game/versus/glyphs";
import { rivalColour } from "../src/game/core/bannerRush/viewModel";

const codes = (p: 0 | 1, buttons: readonly PadButton[] = Object.keys(LOCAL_KEYS[p]) as PadButton[]) => buttons.flatMap((b) => LOCAL_KEYS[p][b]);
const row = (s: string) => s.split(" ");
// The owner's halves (the 6 / T-Y / G-H / B-N middle is a buffer: T G B may be P1's, Y H N P2's).
const LEFT = new Set([...row("Digit1 Digit2 Digit3 Digit4 Digit5 KeyQ KeyW KeyE KeyR KeyT KeyA KeyS KeyD KeyF KeyG KeyZ KeyX KeyC KeyV KeyB ShiftLeft"), "Space"]);
const RIGHT = new Set([
  ...row("Digit7 Digit8 Digit9 Digit0 KeyY KeyU KeyI KeyO KeyP KeyH KeyJ KeyK KeyL Semicolon KeyN KeyM Comma Period"),
  ...row("ArrowUp ArrowDown ArrowLeft ArrowRight ShiftRight Enter"),
]);

describe("local versus keys", () => {
  it("Player 1 is entirely on the left half (plus Space), Player 2 on the right (plus Enter)", () => {
    for (const c of codes(0)) expect(LEFT.has(c), c).toBe(true);
    for (const c of codes(1)) expect(RIGHT.has(c), c).toBe(true);
    expect(LOCAL_KEYS[0].a[0]).toBe("Space");
    expect(LOCAL_KEYS[1].a[0]).toBe("Enter");
    expect(LOCAL_KEYS[0].b[0]).toBe("ShiftLeft");
    expect(LOCAL_KEYS[1].b[0]).toBe("ShiftRight");
  });
  it("the two sets are disjoint and avoid Escape, M, V, Tab and modifiers", () => {
    const p1 = new Set(codes(0));
    for (const c of codes(1)) expect(p1.has(c), c).toBe(false);
    for (const c of [...codes(0), ...codes(1)]) expect(c).not.toMatch(/^(Escape|KeyM|KeyV|Tab|Control|Alt|Meta|Slash|Quote|Backspace)/);
  });
  it("no code is bound twice inside one game, across both players", () => {
    for (const game of Object.keys(LOCAL_USES) as LocalGame[]) {
      const all = [...codes(0, LOCAL_USES[game]), ...codes(1, LOCAL_USES[game])];
      expect(new Set(all).size, game).toBe(all.length);
    }
  });
  it("every code has a glyph", () => {
    for (const c of [...codes(0), ...codes(1)]) expect(glyph(c)).toMatch(/^(Space|Enter|Shift|[↑↓←→;]|[A-Z0-9])$/);
  });
  it("Player 2's colour follows Banner Rush's rival colour", () => {
    for (const c of ["#2f8f83", "#c8892c", "#d09030", "#ffffff", "#000000", "#7a5aa6"]) expect(p2Colour(c)).toBe(rivalColour(c));
  });
});

type Fake = Event & { code: string; key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; repeat: boolean; isComposing: boolean };
function key(type: "keydown" | "keyup", code: string, o: Partial<Fake> = {}): Fake {
  const e = new Event(type, { cancelable: true }) as Fake;
  return Object.assign(e, { code, key: "", shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, isComposing: false, ...o });
}
function rig() {
  const target = new EventTarget();
  let t = 1000;
  const input = createLocalInput(target, { now: () => t });
  const later = vi.fn();
  target.addEventListener("keydown", later); // a later (bubble) listener: core/input, a scene
  const send = (type: "keydown" | "keyup", code: string, o: Partial<Fake> = {}) => {
    const e = key(type, code, o);
    target.dispatchEvent(e);
    return e;
  };
  return { input, send, later, target, tick: (ms: number) => (t += ms) };
}

describe("local input", () => {
  it("routes codes to the right player only", () => {
    const { input, send } = rig();
    send("keydown", "KeyW");
    send("keydown", "ArrowLeft");
    const a = input.read(0, freshPad()),
      b = input.read(1, freshPad());
    expect([a.x, a.y]).toEqual([0, -1]);
    expect([b.x, b.y]).toEqual([-1, 0]);
  });
  it("normalises diagonals", () => {
    const { input, send } = rig();
    send("keydown", "KeyD");
    send("keydown", "KeyS");
    const p = input.read(0, freshPad());
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(1, 6);
  });
  it("edges fire once; repeats are ignored", () => {
    const { input, send } = rig();
    send("keydown", "Space");
    send("keydown", "Space", { repeat: true });
    expect(input.read(0, freshPad())).toMatchObject({ a: true, aDown: true });
    expect(input.read(0, freshPad())).toMatchObject({ a: true, aDown: false });
    send("keydown", "KeyF"); // the alias while Space is held: no second press
    expect(input.read(0, freshPad()).aDown).toBe(false);
  });
  it("a tap shorter than a step still yields aDown then aUp", () => {
    const { input, send } = rig();
    send("keydown", "Enter");
    send("keyup", "Enter");
    expect(input.read(1, freshPad())).toMatchObject({ a: false, aDown: true, aUp: true });
  });
  it("keeps an edge for the tap buffer, then drops it", () => {
    const { input, send, tick } = rig();
    send("keydown", "KeyK");
    tick(TAP_MS - 1);
    expect(input.read(1, freshPad()).aDown).toBe(true);
    send("keyup", "KeyK");
    send("keydown", "KeyK");
    tick(TAP_MS + 1);
    expect(input.read(1, freshPad()).aDown).toBe(false);
  });
  it("picks, prev / next and B edges", () => {
    const { input, send } = rig();
    send("keydown", "KeyO");
    send("keydown", "KeyJ");
    send("keydown", "ShiftRight", { shiftKey: true });
    expect(input.read(1, freshPad())).toMatchObject({ pick: 2, prev: true, next: false, bDown: true, b: true });
    expect(input.read(0, freshPad())).toMatchObject({ pick: -1, prev: false, bDown: false });
  });
  it("blur clears everything", () => {
    const { input, send, target } = rig();
    send("keydown", "KeyA");
    send("keydown", "Space");
    target.dispatchEvent(new Event("blur"));
    expect(input.read(0, freshPad())).toMatchObject({ x: 0, a: false, aDown: false });
  });
  it("ignores Ctrl / Alt / Meta chords (Ctrl+W stays the browser's)", () => {
    const { input, send, later } = rig();
    const e = send("keydown", "KeyW", { ctrlKey: true });
    expect(e.defaultPrevented).toBe(false);
    expect(later).toHaveBeenCalledTimes(1);
    expect(input.read(0, freshPad()).y).toBe(0);
  });
  it("repairs a Shift whose keyup never came", () => {
    const { input, send } = rig();
    send("keydown", "ShiftLeft", { shiftKey: true });
    expect(input.read(0, freshPad()).b).toBe(true);
    send("keydown", "KeyW", { shiftKey: false });
    expect(input.read(0, freshPad()).b).toBe(false);
  });
  it("swallows bound codes on keydown and keyup, passes unbound ones", () => {
    const { send, later } = rig();
    const bound = send("keydown", "Space");
    expect(bound.defaultPrevented).toBe(true);
    expect(later).not.toHaveBeenCalled();
    const up = send("keyup", "Space");
    expect(up.defaultPrevented).toBe(true);
    const free = send("keydown", "KeyM");
    expect(free.defaultPrevented).toBe(false);
    expect(later).toHaveBeenCalledTimes(1);
  });
});
