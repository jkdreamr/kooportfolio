/**
 * The one-line glyph hint strip and the tutorial's three prompts. The hint
 * follows the device used last: <kbd> chips for keys, our own small inline
 * icons (cursor, finger, pull-back arrow) for trackpad/mouse and touch.
 */
import type { ReactNode } from "react";
import type { Phase } from "../../core/football";
import type { LastInput } from "./input";

const Cursor = () => (
  <svg className="fb-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 1v9l2.5-2.4L6.3 11l1.6-.8-1.7-3.3H9.6z" fill="currentColor" />
  </svg>
);
const Finger = () => (
  <svg className="fb-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M5 1.2c.6 0 1 .4 1 1V6l3 .7c.6.2 1 .7 1 1.3L9.6 11H4.3L2.2 7.6c-.3-.5-.1-1 .4-1.2.4-.2.8-.1 1.1.2l.3.4V2.2c0-.6.4-1 1-1z" fill="currentColor" />
  </svg>
);
const PullBack = () => (
  <svg className="fb-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M6 1v7M3 5.5 6 8.5l3-3" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <circle cx="6" cy="10.5" r="1.1" fill="currentColor" />
  </svg>
);
const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>;

type Lines = { presnap: ReactNode; live: ReactNode; run: ReactNode; wait: ReactNode };
const LINES: Record<LastInput, Lines> = {
  keys: {
    presnap: (
      <>
        <K>A</K>
        <K>D</K> play · <K>Space</K> snap
      </>
    ),
    live: (
      <>
        <K>J</K>
        <K>L</K> receiver · hold <K>Space</K> throw · <K>Shift</K> sprint
      </>
    ),
    run: (
      <>
        <K>A</K>
        <K>D</K> steer · <K>Space</K> juke · <K>S</K>+<K>Space</K> dive
      </>
    ),
    wait: (
      <>
        <K>Space</K> skip · <K>Esc</K> pause
      </>
    ),
  },
  pointer: {
    presnap: (
      <>
        <Cursor /> Click a play · click Snap
      </>
    ),
    live: (
      <>
        <Cursor /> Click a receiver, or <PullBack /> drag back and release
      </>
    ),
    run: (
      <>
        <Cursor /> Move to steer · click to juke · double-click to dive
      </>
    ),
    wait: (
      <>
        <Cursor /> Click to skip
      </>
    ),
  },
  touch: {
    presnap: (
      <>
        <Finger /> Tap a play · tap Snap
      </>
    ),
    live: (
      <>
        <Finger /> Tap a receiver, or <PullBack /> pull back and let go
      </>
    ),
    run: (
      <>
        <Finger /> Drag to steer · tap to juke · two fingers to dive
      </>
    ),
    wait: (
      <>
        <Finger /> Tap to skip
      </>
    ),
  },
};

export function Hint({ last, phase, short = false }: { last: LastInput; phase: Phase; short?: boolean }) {
  const l = LINES[last];
  const line = phase === "presnap" ? l.presnap : phase === "live" || phase === "air" ? l.live : phase === "run" || phase === "dead" ? l.run : phase === "rival" ? l.wait : null;
  if (!line) return null;
  return <span className={short ? "fb-hint-line fb-hint-short" : "fb-hint-line"}>{line}</span>;
}

/** Three prompts, one sentence each (≤ 9 words). */
export const TUTORIAL = [{ text: "Snap the ball." }, { text: "Throw to the open man." }, { text: "Run! Take it to the end zone." }] as const;
